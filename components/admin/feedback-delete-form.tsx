import { deleteFeedback } from "@/app/admin/supervisions/[caseId]/feedback-delete-actions";
import RecordActionForm from "@/components/admin/record-action-form";

type FeedbackDeleteFormProps = {
  caseId: string;
  feedbackId: string;
};

export default function FeedbackDeleteForm({
  caseId,
  feedbackId,
}: FeedbackDeleteFormProps) {
  return (
    <RecordActionForm
      action={deleteFeedback}
      fields={{ case_id: caseId, feedback_id: feedbackId }}
      label="Delete feedback"
      pendingLabel="Deleting..."
      confirmMessage="Delete this feedback? This cannot be undone."
      className="mt-3"
      buttonClassName="rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
    />
  );
}
