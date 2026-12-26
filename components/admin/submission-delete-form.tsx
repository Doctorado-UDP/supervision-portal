import { deleteSubmission } from "@/app/admin/supervisions/[caseId]/submission-delete-actions";
import RecordActionForm from "@/components/admin/record-action-form";

type SubmissionDeleteFormProps = {
  caseId: string;
  submissionId: string;
};

export default function SubmissionDeleteForm({
  caseId,
  submissionId,
}: SubmissionDeleteFormProps) {
  return (
    <RecordActionForm
      action={deleteSubmission}
      fields={{ case_id: caseId, submission_id: submissionId }}
      label="Delete submission"
      pendingLabel="Deleting..."
      confirmMessage="Delete this submission, its uploaded file, and all associated feedback? This cannot be undone."
      className="mt-3"
      buttonClassName="rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
    />
  );
}
