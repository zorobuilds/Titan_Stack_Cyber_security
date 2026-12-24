"""
Dataset and Feature Normalizer.
Handles robust header normalization, alias mapping, numeric cleaning,
and feature sufficiency validation for uploaded CSV and Parquet files.
"""
import re
import time
from typing import Dict, List, Tuple, Any, Optional
import polars as pl
import numpy as np

from backend.app.config import FLOW_FEATURES, HIDDEN_METADATA_COLS


def normalize_column_name(col: str) -> str:
    """Normalize a column name by trimming, lowercasing, and removing non-alphanumeric chars."""
    trimmed = col.strip().lower()
    return re.sub(r"[^a-z0-9]", "", trimmed)


# Build a lookup table from normalized keys to canonical feature names
CANONICAL_FEATURE_LOOKUP: Dict[str, str] = {}
for feat in FLOW_FEATURES:
    norm = normalize_column_name(feat)
    CANONICAL_FEATURE_LOOKUP[norm] = feat

# Known aliases for flow features and metadata
KNOWN_ALIASES: Dict[str, str] = {
    # Flow Duration aliases
    "duration": "Flow Duration",
    "flowduration": "Flow Duration",
    "totduration": "Flow Duration",
    "totalduration": "Flow Duration",
    
    # Packets aliases
    "totalfwdpackets": "Total Fwd Packets",
    "totfwdpkts": "Total Fwd Packets",
    "fwdpackets": "Total Fwd Packets",
    "totalbwdpackets": "Total Backward Packets",
    "totbwdpkts": "Total Backward Packets",
    "bwdpackets": "Total Backward Packets",
    
    # Packet lengths
    "totlenfwdpkts": "Total Length of Fwd Packets",
    "totlenbwdpkts": "Total Length of Bwd Packets",
    "fwdpktlenmax": "Fwd Packet Length Max",
    "fwdpktlenmin": "Fwd Packet Length Min",
    "fwdpktlenmean": "Fwd Packet Length Mean",
    "fwdpktlenstd": "Fwd Packet Length Std",
    "bwdpktlenmax": "Bwd Packet Length Max",
    "bwdpktlenmin": "Bwd Packet Length Min",
    "bwdpktlenmean": "Bwd Packet Length Mean",
    "bwdpktlenstd": "Bwd Packet Length Std",
    
    # Duplicate Fwd Header Length aliases (often Fwd Header Length.1 or Fwd Header Length 1)
    "fwdheaderlength1": "Fwd Header Length_duplicated_0",
    "fwdheaderlengthduplicated0": "Fwd Header Length_duplicated_0",
    "fwdheaderlength0": "Fwd Header Length",
    # CICFlowMeter-2018 & snake_case (NIDS2025) aliases
    "dstport": "Destination Port",
    "flowbyts": "Flow Bytes/s",
    "flowbytss": "Flow Bytes/s",
    "flowpktss": "Flow Packets/s",
    "fwdiattot": "Fwd IAT Total",
    "bwdiattot": "Bwd IAT Total",
    "fwdheaderlen": "Fwd Header Length",
    "bwdheaderlen": "Bwd Header Length",
    "fwdpktss": "Fwd Packets/s",
    "bwdpktss": "Bwd Packets/s",
    "pktlenmin": "Min Packet Length",
    "pktlenmax": "Max Packet Length",
    "pktlenmean": "Packet Length Mean",
    "pktlenstd": "Packet Length Std",
    "pktlenvar": "Packet Length Variance",
    "finflagcnt": "FIN Flag Count",
    "synflagcnt": "SYN Flag Count",
    "rstflagcnt": "RST Flag Count",
    "pshflagcnt": "PSH Flag Count",
    "ackflagcnt": "ACK Flag Count",
    "urgflagcnt": "URG Flag Count",
    "cwrflagcount": "CWE Flag Count",
    "eceflagcnt": "ECE Flag Count",
    "pktsizeavg": "Average Packet Size",
    "fwdsegsizeavg": "Avg Fwd Segment Size",
    "bwdsegsizeavg": "Avg Bwd Segment Size",
    "fwdbytsbavg": "Fwd Avg Bytes/Bulk",
    "fwdpktsbavg": "Fwd Avg Packets/Bulk",
    "fwdblkrateavg": "Fwd Avg Bulk Rate",
    "bwdbytsbavg": "Bwd Avg Bytes/Bulk",
    "bwdpktsbavg": "Bwd Avg Packets/Bulk",
    "bwdblkrateavg": "Bwd Avg Bulk Rate",
    "subflowfwdpkts": "Subflow Fwd Packets",
    "subflowfwdbyts": "Subflow Fwd Bytes",
    "subflowbwdpkts": "Subflow Bwd Packets",
    "subflowbwdbyts": "Subflow Bwd Bytes",
    "initfwdwinbyts": "Init_Win_bytes_forward",
    "initbwdwinbyts": "Init_Win_bytes_backward",
    "fwdactdatapkts": "act_data_pkt_fwd",
    "fwdsegsizemin": "min_seg_size_forward",
    
    # Metadata aliases
    "srcip": "source_ip",
    "sourceip": "source_ip",
    "source": "source_ip",
    "ipsrc": "source_ip",
    "dstip": "destination_ip",
    "destip": "destination_ip",
    "destinationip": "destination_ip",
    "destination": "destination_ip",
    "ipdst": "destination_ip",
    "srcport": "source_port",
    "sourceport": "source_port",
    "sport": "source_port",
    "destport": "destination_port",
    "destinationport": "destination_port",
    "dport": "destination_port",
    "proto": "protocol",
    "protocol": "protocol",
    "timestamp": "time_offset",
    "time": "time_offset",
    "timeoffset": "time_offset",
    "seq": "seq",
    "sequence": "seq",
    "recordid": "record_id",
    "id": "record_id",
    "flowid": "record_id",
}


def sanitize_dataframe(df: pl.DataFrame) -> Tuple[pl.DataFrame, Dict[str, Any]]:
    """
    Sanitize and map incoming dataset headers to canonical flow features and metadata.
    Returns the sanitized DataFrame and an audit dictionary detailing column matching.
    """
    original_cols = df.columns
    rename_mapping: Dict[str, str] = {}
    matched_features: List[str] = []
    matched_metadata: List[str] = []

    # Map each column in the input DataFrame
    for orig_col in original_cols:
        clean_key = normalize_column_name(orig_col)
        
        # 1. Check canonical flow features first
        if clean_key in CANONICAL_FEATURE_LOOKUP:
            canonical = CANONICAL_FEATURE_LOOKUP[clean_key]
            if orig_col != canonical and canonical not in original_cols and canonical not in rename_mapping.values():
                rename_mapping[orig_col] = canonical
            if canonical not in matched_features:
                matched_features.append(canonical)
        # 2. Check known aliases
        elif clean_key in KNOWN_ALIASES:
            canonical = KNOWN_ALIASES[clean_key]
            if orig_col != canonical and canonical not in original_cols and canonical not in rename_mapping.values():
                rename_mapping[orig_col] = canonical
            if canonical in FLOW_FEATURES and canonical not in matched_features:
                matched_features.append(canonical)
            elif canonical in HIDDEN_METADATA_COLS and canonical not in matched_metadata:
                matched_metadata.append(canonical)
        elif orig_col in FLOW_FEATURES and orig_col not in matched_features:
            matched_features.append(orig_col)

    # Rename matched columns safely
    if rename_mapping:
        df = df.rename(rename_mapping)

    # Synthesize CICIDS2017's duplicated Fwd Header Length column from Fwd Header Length if missing
    if "Fwd Header Length_duplicated_0" not in df.columns and "Fwd Header Length" in df.columns:
        df = df.with_columns(pl.col("Fwd Header Length").alias("Fwd Header Length_duplicated_0"))
        if "Fwd Header Length_duplicated_0" not in matched_features:
            matched_features.append("Fwd Header Length_duplicated_0")

    # Ensure Destination Port feature is populated even if input used metadata alias 'destination_port'
    if "Destination Port" not in df.columns and "destination_port" in df.columns:
        df = df.with_columns(pl.col("destination_port").alias("Destination Port"))
        if "Destination Port" not in matched_features:
            matched_features.append("Destination Port")

    # Calculate match statistics
    t0 = time.perf_counter()
    missing_features = [f for f in FLOW_FEATURES if f not in df.columns]
    match_ratio = len(matched_features) / float(len(FLOW_FEATURES))
    is_insufficient = match_ratio < 0.25

    # 1. Synthesize missing features concurrently in Polars (Rust engine)
    if missing_features:
        missing_exprs = [pl.lit(0.0).alias(missing_feat) for missing_feat in missing_features]
        df = df.with_columns(missing_exprs)

    # 2. Convert all 78 flow features to Float64 and sanitize non-finite values (NaN / Inf / -Inf)
    # Executed as a single vectorized expression plan in Rust across all CPU cores
    feature_exprs = []
    for feat in FLOW_FEATURES:
        casted = pl.col(feat).cast(pl.Float64, strict=False)
        feature_exprs.append(
            pl.when(casted.is_infinite() | casted.is_nan() | casted.is_null())
            .then(0.0)
            .otherwise(casted)
            .alias(feat)
        )
    df = df.with_columns(feature_exprs)

    # 3. Ensure metadata columns exist using native Polars expressions
    cols = df.columns
    n_rows = len(df)
    # Report placeholder metadata: made-up IPs make correlation and blocking results meaningless
    synthesized_metadata = [
        c for c in HIDDEN_METADATA_COLS
        if c not in cols and not (c == "destination_port" and "Destination Port" in cols)
    ]
    meta_exprs = []

    if "seq" not in cols:
        df = df.with_columns(pl.int_range(1, n_rows + 1, eager=False).cast(pl.Int64).alias("seq"))
    else:
        seq_casted = pl.col("seq").cast(pl.Int64, strict=False)
        seq_series = df.select(seq_casted.alias("seq"))["seq"]
        if seq_series.null_count() == n_rows:
            meta_exprs.append(pl.int_range(1, n_rows + 1, eager=False).cast(pl.Int64).alias("seq"))
        elif seq_series.null_count() > 0:
            # Fill missing seq values monotonically above existing max so seq_map never collides
            max_existing = int(seq_series.max() or 0)
            null_offset = seq_casted.is_null().cast(pl.Int64).cum_sum()
            meta_exprs.append(
                pl.when(seq_casted.is_null())
                .then(pl.lit(max_existing) + null_offset)
                .otherwise(seq_casted)
                .alias("seq")
            )
        else:
            meta_exprs.append(seq_casted.alias("seq"))

    if "record_id" not in cols:
        df = df.with_columns(pl.Series("record_id", [f"U{i:06d}" for i in range(1, n_rows + 1)], dtype=pl.Utf8))
    else:
        rec_casted = pl.col("record_id").cast(pl.Utf8, strict=False)
        fallback_ids = pl.format("U{}", pl.int_range(1, n_rows + 1, eager=False))
        meta_exprs.append(
            pl.when(rec_casted.is_null() | (rec_casted.str.strip_chars() == ""))
            .then(fallback_ids)
            .otherwise(rec_casted)
            .alias("record_id")
        )

    if "source_ip" not in cols:
        df = df.with_columns(pl.Series("source_ip", ["192.168.1.100" if i % 5 != 0 else "10.0.0.50" for i in range(n_rows)], dtype=pl.Utf8))
    else:
        meta_exprs.append(pl.col("source_ip").cast(pl.Utf8, strict=False).fill_null("192.168.1.100"))

    if "destination_ip" not in cols:
        df = df.with_columns(pl.Series("destination_ip", ["10.0.0.5" for _ in range(n_rows)], dtype=pl.Utf8))
    else:
        meta_exprs.append(pl.col("destination_ip").cast(pl.Utf8, strict=False).fill_null("10.0.0.5"))

    if "source_port" not in cols:
        df = df.with_columns(pl.Series("source_port", [40000 + (i % 1000) for i in range(n_rows)], dtype=pl.Int64))
    else:
        meta_exprs.append(pl.col("source_port").cast(pl.Float64, strict=False).cast(pl.Int64, strict=False).fill_null(44321))

    if "destination_port" not in df.columns:
        if "Destination Port" in df.columns:
            meta_exprs.append(pl.col("Destination Port").cast(pl.Int64, strict=False).fill_null(80).alias("destination_port"))
        else:
            df = df.with_columns(pl.Series("destination_port", [80 for _ in range(n_rows)], dtype=pl.Int64))
    else:
        meta_exprs.append(pl.col("destination_port").cast(pl.Float64, strict=False).cast(pl.Int64, strict=False).fill_null(80))

    if "protocol" not in cols:
        df = df.with_columns(pl.Series("protocol", [6 for _ in range(n_rows)], dtype=pl.Int64))
    else:
        meta_exprs.append(pl.col("protocol").cast(pl.Float64, strict=False).cast(pl.Int64, strict=False).fill_null(6))

    if "time_offset" not in cols:
        df = df.with_columns(pl.Series("time_offset", [f"{i // 60:02d}:{i % 60:02d}.0" for i in range(n_rows)], dtype=pl.Utf8))
    else:
        meta_exprs.append(pl.col("time_offset").cast(pl.Utf8, strict=False).fill_null("00:00.0"))

    if "day" not in cols:
        df = df.with_columns(pl.Series("day", ["2026-10-31" for _ in range(n_rows)], dtype=pl.Utf8))
    else:
        meta_exprs.append(pl.col("day").cast(pl.Utf8, strict=False).fill_null("2026-10-31"))

    if meta_exprs:
        df = df.with_columns(meta_exprs)

    cleaning_time_ms = round((time.perf_counter() - t0) * 1000, 2)

    audit_info = {
        "engine": "Polars (Rust High-Performance Engine)",
        "backend": "Polars / Apache Arrow / Rust",
        "original_columns_count": len(original_cols),
        "matched_features_count": len(matched_features),
        "missing_features_count": len(missing_features),
        "matched_features": matched_features,
        "missing_features": missing_features,
        "match_ratio": round(match_ratio, 3),
        "is_insufficient": is_insufficient,
        "cleaning_time_ms": cleaning_time_ms,
        "synthesized_metadata": synthesized_metadata,
    }

    return df, audit_info
