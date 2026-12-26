"use server";

import { revalidatePath } from "next/cache";

import { requireGlobalSupervisor } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";

import type { FeedbackActionState } from "./actions";

function revalidateSupervisionPages(caseId: string) {
  revalidatePath("/admin");
  revalidatePath(`/admin/supervisions/${caseId}`);
  revalidatePath("/student");
}

export async function deleteFeedback(
  _previousState: FeedbackActionState,
  formData: FormData
): Promise<FeedbackActionState> {
  await requireGlobalSupervisor();
  const supabase = await createClient();
  const caseId = String(formData.get("case_id") ?? "").trim();
  const feedbackId = String(formData.get("feedback_id") ?? "").trim();

  if (!caseId || !feedbackId) {
    return { error: "The feedback could not be identified.", success: null };
  }

  const { data: feedbackItem, error: feedbackError } = await supabase
    .from("feedback")
    .select("id, submission_id")
    .eq("id", feedbackId)
    .maybeSingle();

  if (feedbackError || !feedbackItem) {
    console.error(feedbackError);
    return { error: "The feedback could not be found.", success: null };
  }

  const { data: submission, error: submissionError } = await supabase
    .from("submissions")
    .select("id")
    .eq("id", feedbackItem.submission_id)
    .eq("case_id", caseId)
    .maybeSingle();

  if (submissionError || !submission) {
    console.error(submissionError);
    return {
      error: "The feedback does not belong to this supervision.",
      success: null,
    };
  }

  const { data: deleted, error } = await supabase
    .from("feedback")
    .delete()
    .eq("id", feedbackId)
    .select("id");

  if (error || !deleted || deleted.length === 0) {
    console.error(error ?? "Feedback deletion matched no row.");
    return { error: "Unable to delete the feedback.", success: null };
  }

  revalidateSupervisionPages(caseId);
  return { error: null, success: "Feedback deleted." };
}
