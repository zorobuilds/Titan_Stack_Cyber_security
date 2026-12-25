import { useEffect, useState } from 'react';
import { readJson } from './upload';

interface RunInfo {
  filename: string;
  source: string;
  total_records: number;
  allowed_count: number;
  blocked_count: number;
  policies_count: number;
}

/** Descriptions of the CSV exports, with row counts taken from the run that is loaded now */
export function useSubmissionFiles(enabled = true) {
  const [run, setRun] = useState<RunInfo | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetch('/api/dataset/current')
      .then((res) => readJson<RunInfo>(res))
      .then((data) => active && setRun(data))
      .catch(() => active && setRun(null));
    return () => {
      active = false;
    };
  }, [enabled]);

  const flows = run ? `${run.total_records.toLocaleString()} flows` : '---';
  const rules = run ? `${run.policies_count} rule${run.policies_count === 1 ? '' : 's'}` : '---';
  return {
    datasetName: run?.filename ?? '---',
    files: [
      {
        name: 'classification.csv',
        rows: flows,
        desc: 'Class, anomaly score and evidence status for every flow.',
        columns: 'record_id, predicted_class, anomaly_score, evidence_status',
      },
      {
        name: 'policy.csv',
        rows: rules,
        desc: 'Temporary rules created during the replay.',
        columns: 'policy_id, activated_after_record_id, scope_type, scope_value, expires_after_record_id, policy_action',
      },
      {
        name: 'policies.csv',
        rows: rules,
        desc: 'Same content as policy.csv, under the alternative template name.',
        columns: 'same as policy.csv',
      },
      {
        name: 'replay.csv',
        rows: run ? `${run.allowed_count} allowed, ${run.blocked_count} blocked` : '---',
        desc: 'Allow or block decision for every flow, with the rule that applied.',
        columns: 'record_id, action, applied_policy_id',
      },
    ],
  };
}
