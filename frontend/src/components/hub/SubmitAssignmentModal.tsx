import React, { useState, useEffect } from "react";
import api from "../../services/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface SubmitAssignmentModalProps {
  assignment: {
    _id: string;
    title: string;
    description?: string;
    dueDate: string;
    totalPoints: number;
    type: string;
  };
  onClose: () => void;
}

export default function SubmitAssignmentModal({ assignment, onClose }: SubmitAssignmentModalProps) {
  const queryClient = useQueryClient();

  const [content, setContent] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch current student submission for this assignment
  const { data: submissionData, isLoading: isLoadingSubmission } = useQuery({
    queryKey: ["my-submission", assignment._id],
    queryFn: async () => {
      try {
        const res = await api.get(`/assignment/${assignment._id}/my-submission`);
        return res.data;
      } catch (err: any) {
        if (err.response?.status === 404) return null;
        throw err;
      }
    },
  });

  // GET /my-submission returns the submission document itself (or 404 -> null)
  const submission = submissionData ?? undefined;
  const isGraded = submission?.status === "graded";
  const isSubmitted = !!submission;

  // Sync state if a submission already exists
  useEffect(() => {
    if (submission) {
      if (submission.content) setContent(submission.content);
      if (submission.attachments) setAttachments(submission.attachments);
    }
  }, [submission]);

  // Mutation for submitting work
  const submitMutation = useMutation({
    mutationFn: async (payload: { content: string; attachments: string[] }) => {
      const res = await api.post(`/assignment/${assignment._id}/submit`, payload);
      return res.data;
    },
    onSuccess: () => {
      setErrorMessage(null);
      queryClient.invalidateQueries({ queryKey: ["my-submission", assignment._id] });
      queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0]?.message || "Failed to submit assignment";
      setErrorMessage(msg);
    },
  });

  const handleAddAttachment = () => {
    if (!attachmentUrl.trim()) return;
    try {
      new URL(attachmentUrl.trim());
      if (attachments.length >= 5) {
        setErrorMessage("Maximum of 5 attachments allowed.");
        return;
      }
      setAttachments([...attachments, attachmentUrl.trim()]);
      setAttachmentUrl("");
      setErrorMessage(null);
    } catch {
      setErrorMessage("Please enter a valid URL (e.g. https://github.com/...)");
    }
  };

  const handleRemoveAttachment = (indexToRemove: number) => {
    setAttachments(attachments.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedContent = content.trim();
    if (!trimmedContent && attachments.length === 0) {
      setErrorMessage("Please provide either your written answer or at least one link attachment.");
      return;
    }

    submitMutation.mutate({
      content: trimmedContent,
      attachments,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-bg-surface p-6 sm:p-8 rounded-3xl border border-white/10 shadow-2xl w-full max-w-2xl relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-text-secondary hover:text-white transition-colors cursor-pointer"
        >
          ✕
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-brand-primary/20 text-brand-primary border border-brand-primary/30">
            {assignment.type}
          </span>
          <span className="text-text-secondary text-sm font-medium">
            Due: {new Date(assignment.dueDate).toLocaleDateString()}
          </span>
        </div>

        <h2 className="text-2xl font-bold text-text-primary mb-2">{assignment.title}</h2>
        {assignment.description && (
          <p className="text-text-secondary text-sm mb-6 bg-black/20 p-4 rounded-xl border border-white/5 whitespace-pre-wrap">
            {assignment.description}
          </p>
        )}

        {/* Status Banner */}
        {isLoadingSubmission ? (
          <div className="text-center py-4 text-text-secondary text-sm">Checking submission status...</div>
        ) : (
          <div className="mb-6 p-4 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white/5 border-white/10">
            <div>
              <div className="text-xs uppercase font-bold tracking-wider text-text-secondary mb-1">Status</div>
              <div className="flex items-center gap-2">
                {isGraded ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-green-500/20 text-green-400 border border-green-500/30">
                    ✓ Graded
                  </span>
                ) : isSubmitted ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-green-500/20 text-green-400 border border-green-500/30">
                    ✓ Submitted (Awaiting Grade)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                    Pending Submission
                  </span>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-xs uppercase font-bold tracking-wider text-text-secondary mb-1">Grade</div>
              {isGraded ? (
                <span className="text-lg font-bold text-green-400">
                  {submission.grade} / {assignment.totalPoints} pts
                </span>
              ) : isSubmitted ? (
                <span className="text-lg font-bold text-red-400">
                  -- / {assignment.totalPoints} pts
                </span>
              ) : (
                <span className="text-sm font-medium text-text-secondary">
                  Not graded yet ({assignment.totalPoints} pts)
                </span>
              )}
            </div>
          </div>
        )}

        {/* Feedback Section if Graded */}
        {isGraded && submission?.feedback && (
          <div className="mb-6 p-4 rounded-xl bg-brand-primary/10 border border-brand-primary/20">
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-primary mb-1">Teacher Feedback</h4>
            <p className="text-text-primary text-sm whitespace-pre-wrap">{submission.feedback}</p>
          </div>
        )}

        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-bold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Your Written Work / Notes
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              disabled={isGraded || submitMutation.isPending}
              placeholder="Type your answer, explanations, or solution summary..."
              className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white min-h-[120px] focus:outline-none focus:border-brand-primary transition-all resize-none disabled:opacity-50 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Attachment Links (GitHub, Google Drive, Docs, etc.)
            </label>

            {!isGraded && (
              <div className="flex gap-2 mb-3">
                <input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://..."
                  disabled={submitMutation.isPending || attachments.length >= 5}
                  className="flex-1 bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-brand-primary transition-all disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={handleAddAttachment}
                  disabled={submitMutation.isPending || attachments.length >= 5}
                  className="bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all disabled:opacity-50 cursor-pointer"
                >
                  + Add Link
                </button>
              </div>
            )}

            {attachments.length > 0 && (
              <div className="flex flex-col gap-2">
                {attachments.map((url, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10 text-sm"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-primary hover:underline truncate max-w-[80%]"
                    >
                      🔗 {url}
                    </a>
                    {!isGraded && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(idx)}
                        className="text-text-secondary hover:text-red-400 text-xs px-2 py-1"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium">
              {errorMessage}
            </div>
          )}

          {submitMutation.isSuccess && (
            <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-xs font-medium">
              Work submitted successfully!
            </div>
          )}

          <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="bg-white/10 hover:bg-white/20 text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer"
            >
              Close
            </button>
            {!isGraded && (
              <button
                type="submit"
                disabled={submitMutation.isPending}
                className="bg-brand-primary hover:bg-brand-secondary text-white px-8 py-2.5 rounded-xl font-bold text-sm transition-all shadow-[0_0_15px_rgba(var(--brand-primary),0.3)] hover:shadow-[0_0_25px_rgba(var(--brand-primary),0.5)] disabled:opacity-50 cursor-pointer"
              >
                {submitMutation.isPending
                  ? "Submitting..."
                  : isSubmitted
                  ? "Update Submission"
                  : "Turn In Work"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
