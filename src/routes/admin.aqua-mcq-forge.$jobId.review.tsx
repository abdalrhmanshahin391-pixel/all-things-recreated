import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  Edit3,
  Flag,
  Check,
  CheckCheck,
  Filter,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Quote,
  ShieldCheck,
  BookOpen,
  Globe,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { guardRedirect } from "@/lib/guard-redirect";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ReactMarkdown from "react-markdown";
import {
  amfGetJob,
  amfListItems,
  amfUpdateItem,
  amfSetItemsStatus,
  amfPurgeDuplicates,
} from "@/lib/aqua-mcq-forge.functions";
import { formatQuestionStem, ensureCombinedStemWithStatements, HAS_FIRST_STATEMENT } from "@/lib/question-format";

import { stripSourceCitation } from "@/lib/aqua-mcq-forge.explanation";

export const Route = createFileRoute("/admin/aqua-mcq-forge/$jobId/review")({
  head: () => ({
    meta: [
      { title: "Review Questions — Aqua MCQ Forge" },
      { name: "description", content: "Review and approve authored medical MCQs with 7-point validation." },
    ],
  }),
  component: AquaMcqForgeReview,
});

function AquaMcqForgeReview() {
  const { jobId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) guardRedirect(navigate);
  }, [loading, user, navigate]);

  const getJob = useServerFn(amfGetJob);
  const listItems = useServerFn(amfListItems);
  const updateItem = useServerFn(amfUpdateItem);
  const setItemsStatus = useServerFn(amfSetItemsStatus);
  const purgeDuplicatesFn = useServerFn(amfPurgeDuplicates);

  const [job, setJob] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  async function handlePurgeDuplicates() {
    if (!confirm("Are you sure you want to permanently delete all duplicate and rejected questions?")) return;
    try {
      setBusy(true);
      await purgeDuplicatesFn({ data: { jobId } });
      toast.success("Duplicate and rejected questions have been purged.");
      await refresh();
    } catch (e: any) {
      toast.error(e?.message || "Failed to purge duplicates.");
    } finally {
      setBusy(false);
    }
  }

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [topicFilter, setTopicFilter] = useState<string>("all");

  // Expandable state for validation details
  const [expandedVal, setExpandedVal] = useState<Record<string, boolean>>({});

  // Editing state
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    stem: "",
    explanation: "",
  });

  const refresh = useCallback(async () => {
    try {
      setBusy(true);
      const res: any = await getJob({ data: { jobId } });
      setJob(res.job);
      setTopics(res.topics ?? []);

      const qItems: any = await listItems({
        data: {
          jobId,
          statusFilter: statusFilter as any,
          topicId: topicFilter !== "all" ? topicFilter : undefined,
        },
      });
      setItems(qItems ?? []);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load review items.");
    } finally {
      setBusy(false);
    }
  }, [getJob, listItems, jobId, statusFilter, topicFilter]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleSetStatus(itemId: string, status: "approved" | "rejected" | "pending") {
    try {
      await updateItem({ data: { itemId, patch: { status } } });
      setItems((prev) => prev.map((item) => (item.id === itemId ? { ...item, status } : item)));
      toast.success(`Question marked as ${status}.`);
    } catch (e: any) {
      toast.error(e?.message || "Failed to update question status.");
    }
  }

  async function handleRemoveImage(itemId: string) {
    try {
      await updateItem({ data: { itemId, patch: { image_url: null, has_image: false } } });
      setItems((prev) => prev.map((item) => (item.id === itemId ? { ...item, image_url: null, has_image: false } : item)));
      toast.success("Image removed from question.");
    } catch (e: any) {
      toast.error(e?.message || "Failed to remove image.");
    }
  }

  async function handleBulkApprove() {
    const pendingIds = items.filter((i) => i.status === "pending" || i.status === "needs_review").map((i) => i.id);
    if (!pendingIds.length) {
      toast.info("No pending questions to approve.");
      return;
    }
    try {
      setBusy(true);
      await setItemsStatus({ data: { itemIds: pendingIds, status: "approved" } });
      toast.success(`Approved ${pendingIds.length} question(s)!`);
      await refresh();
    } catch (e: any) {
      toast.error(e?.message || "Bulk approval failed.");
    } finally {
      setBusy(false);
    }
  }

  function openEdit(item: any) {
    setEditingItem(item);
    setEditForm({
      stem: item.stem || "",
      explanation: item.explanation || "",
    });
  }

  async function saveEdit() {
    if (!editingItem) return;
    try {
      setBusy(true);
      await updateItem({
        data: {
          itemId: editingItem.id,
          patch: {
            stem: editForm.stem,
            explanation: editForm.explanation,
          },
        },
      });
      toast.success("Question updated.");
      setEditingItem(null);
      await refresh();
    } catch (e: any) {
      toast.error(e?.message || "Failed to save edits.");
    } finally {
      setBusy(false);
    }
  }

  const approvedCount = items.filter((i) => i.status === "approved").length;

  return (
    <div className="min-h-screen bg-muted text-foreground pb-20">
      <div className="mx-auto max-w-7xl px-4 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold first-letter:uppercase text-muted-foreground mb-1">
              <Link to="/admin/aqua-mcq-forge/$jobId" params={{ jobId }} className="hover:text-primary transition flex items-center gap-1">
                <ArrowLeft size={13} /> Studio
              </Link>
              <span>/</span>
              <span>Question Review</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight flex items-center gap-3">
              Review Authored Questions
              <Badge variant="outline" className="text-primary bg-primary/10 border-primary/30">
                {items.length} question(s)
              </Badge>
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Verify accuracy, inspect 7-point validation reports, and approve questions for import.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={handlePurgeDuplicates}
              disabled={busy || items.length === 0}
              variant="outline"
              className="border-rose-200 text-rose-700 hover:bg-rose-100 gap-1.5 text-xs font-semibold"
            >
              <Trash2 size={14} /> Purge Duplicates
            </Button>

            <Button
              onClick={handleBulkApprove}
              disabled={busy || items.length === 0}
              variant="outline"
              className="border-emerald-200 text-emerald-700 hover:bg-emerald-100 gap-1.5 text-xs font-semibold"
            >
              <CheckCheck size={16} /> Approve All Pending
            </Button>

            <Link to="/admin/aqua-mcq-forge/$jobId/import" params={{ jobId }}>
              <Button
                disabled={approvedCount === 0}
                className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 text-xs font-semibold"
              >
                <ExternalLink size={16} /> Import to Course ({approvedCount})
              </Button>
            </Link>
          </div>

        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-6 p-3 bg-card rounded-2xl border border-border">
          <div className="flex items-center gap-3">
            <Filter size={16} className="text-muted-foreground" />
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Status:</span>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="needs_review">Needs Review</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Topic:</span>
              <Select value={topicFilter} onValueChange={setTopicFilter}>
                <SelectTrigger className="w-48 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Topics</SelectItem>
                  {topics.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="text-xs text-muted-foreground">
            Showing <strong className="text-foreground">{items.length}</strong> questions
          </div>
        </div>

        {/* Questions Cards List */}
        <div className="mt-6 space-y-6">
          {busy && items.length === 0 ? (
            <div className="py-20 text-center text-muted-foreground">
              <Loader2 className="animate-spin mx-auto text-primary mb-2" size={24} />
              Loading questions...
            </div>
          ) : items.length === 0 ? (
            <div className="py-20 text-center bg-card rounded-2xl border border-dashed border-border">
              <p className="text-muted-foreground font-semibold">No questions found matching your filter.</p>
              <Link to="/admin/aqua-mcq-forge/$jobId" params={{ jobId }} className="mt-3 inline-block">
                <Button size="sm" variant="outline" className="gap-1.5 mt-2">
                  <ArrowLeft size={14} /> Back to Studio to Generate
                </Button>
              </Link>
            </div>
          ) : (
            items.map((item, idx) => {
              const valReport = item.validation_report || {};
              const checks = valReport.checks || {};
              const isExpanded = !!expandedVal[item.id];
              const isCombined = item.form === "B";

              return (
                <Card
                  key={item.id}
                  className={`bg-card transition-all ${
                    item.status === "approved"
                      ? "border-emerald-200 ring-1 ring-emerald-200"
                      : item.status === "needs_review"
                      ? "border-rose-200 ring-1 ring-rose-200"
                      : "border-border"
                  }`}
                >
                  <CardHeader className="pb-3 border-b border-border">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-foreground">#{idx + 1}</span>

                        <Badge variant="outline" className="text-xs font-semibold bg-muted">
                          {item.topic_name || "General"}
                        </Badge>

                        <Badge
                          variant="secondary"
                          className={
                            isCombined
                              ? "bg-primary/10 text-primary border-primary/30 font-semibold"
                              : "bg-primary/10 text-primary border-primary/30 font-semibold"
                          }
                        >
                          {isCombined ? "Combined (Form B)" : "Standard (Form A)"}
                        </Badge>

                        <Badge
                          variant="outline"
                          className={
                            item.difficulty === "easy"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold capitalize"
                              : item.difficulty === "medium"
                              ? "bg-amber-50 text-amber-700 border-amber-200 font-semibold capitalize"
                              : "bg-rose-50 text-rose-700 border-rose-200 font-semibold capitalize"
                          }
                        >
                          {item.difficulty}
                        </Badge>

                        {item.objective === "tricky" ? (
                          <Badge className="bg-amber-50 text-amber-700 border-amber-200 gap-1 text-xs font-semibold">
                            ⚠️ Cognitive Trap
                          </Badge>
                        ) : item.objective === "recall" ? (
                          <Badge className="bg-primary/10 text-primary border-primary/30 gap-1 text-xs font-semibold">
                            ⚡ Direct PDF Recall
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-muted-foreground first-letter:uppercase">
                            {item.objective}
                          </Badge>
                        )}

                        {item.source_fidelity?.origin === "external_literature" ? (
                          <Badge className="bg-primary/10 text-primary border-primary/30 gap-1 text-xs font-semibold">
                            <Globe size={11} /> Board / Web Literature
                          </Badge>
                        ) : (
                          <Badge className="bg-muted text-foreground border-border gap-1 text-xs font-semibold">
                            <BookOpen size={11} /> Textbook PDF
                          </Badge>
                        )}


                        {/* Deduplication similarity score */}
                        {item.dup_score > 0 && (
                          <span className="text-xs font-mono text-muted-foreground">
                            Similarity: {item.dup_score}%
                          </span>
                        )}
                      </div>

                      {/* Status indicator */}
                      <Badge
                        className={
                          item.status === "approved"
                            ? "bg-emerald-600 text-primary-foreground font-semibold"
                            : item.status === "rejected"
                            ? "bg-rose-700 text-primary-foreground font-semibold"
                            : item.status === "needs_review"
                            ? "bg-amber-600 text-primary-foreground font-semibold"
                            : "bg-muted text-foreground font-semibold"
                        }
                      >
                        {item.status.toUpperCase().replace("_", " ")}
                      </Badge>
                    </div>

                    {/* 7-Point Validation Summary Pill */}
                    <div className="mt-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedVal((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                        }
                        className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between text-xs transition ${
                          item.validation_passed
                            ? "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold"
                            : "border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {item.validation_passed ? (
                            <CheckCircle2 size={16} className="text-emerald-700" />
                          ) : (
                            <AlertTriangle size={16} className="text-rose-700" />
                          )}
                          <span>
                            {item.validation_passed
                              ? "7-Point Quality Verification: Passed All Checks"
                              : `Validation Issues Flagged (${item.validation_attempts} attempt(s))`}:
                          </span>
                          <span className="font-normal text-muted-foreground truncate max-w-md">
                            {item.flag_reason || "Verified against textbook source."}
                          </span>
                        </div>
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 p-3.5 rounded-xl bg-muted border border-border text-xs space-y-1.5">
                          <div className="font-semibold text-foreground mb-2">7-Point Quality Checklist:</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div className="flex items-center gap-1.5">
                              {checks.answer_supported_by_source ? "✅" : "❌"}{" "}
                              <span>Answer supported by source</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {checks.exactly_one_correct_answer ? "✅" : "❌"}{" "}
                              <span>Unambiguous single correct answer</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {checks.distractors_plausible ? "✅" : "❌"}{" "}
                              <span>Distractors plausible & challenging</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {checks.explanation_agrees_with_source ? "✅" : "❌"}{" "}
                              <span>Explanation agrees with source</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {checks.difficulty_matches_target ? "✅" : "❌"}{" "}
                              <span>Difficulty matches target</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {checks.question_type_correct ? "✅" : "❌"}{" "}
                              <span>Form matches Standard/Combined</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {checks.no_information_outside_source ? "✅" : "❌"}{" "}
                              <span>Zero unverified outside information</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-4">
                    {/* Image illustration if present */}
                    {(item.has_image || item.image_url) && item.image_url && (
                      <div className="rounded-xl overflow-hidden border border-border bg-muted max-w-md mx-auto">
                        <img
                          src={item.image_url}
                          alt="Medical Literature Reference"
                          className="w-full h-auto object-contain max-h-80 bg-card"
                          loading="lazy"
                          onError={(e) => {
                            const parent = (e.currentTarget as HTMLElement).parentElement;
                            if (parent) {
                              parent.innerHTML = '<div class="p-4 text-xs text-muted-foreground text-center italic">Medical image preview unavailable.</div>';
                            }
                          }}
                        />
                        <div className="p-2 text-xs text-muted-foreground bg-card border-t border-border flex items-center justify-between gap-2">
                          <span className="truncate">{item.image_prompt ? `Reference: ${item.image_prompt}` : "Verified Medical Micrograph"}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-semibold text-primary">Wikimedia Verified</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(item.id)}
                              className="text-rose-700 hover:text-rose-700 text-xs font-semibold flex items-center gap-0.5 ml-1 transition"
                            >
                              <Trash2 size={11} /> Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    )}


                    {/* Question Stem */}
                    <div className="text-base font-semibold text-foreground leading-relaxed whitespace-pre-wrap">
                      {ensureCombinedStemWithStatements(item.stem, item.explanation, item.options)}
                    </div>

                    {/* Form B Statements if applicable and not already in stem */}
                    {isCombined &&
                      !HAS_FIRST_STATEMENT.test(item.stem) &&
                      Array.isArray(item.statements) &&
                      item.statements.length > 0 && (
                      <div className="space-y-1.5 pl-4 border-l-2 border-primary/30 py-1">
                        {item.statements.map((s: any, sIdx: number) => (
                          <div key={sIdx} className="text-sm text-foreground">
                            <span className="font-semibold text-primary">{s.n})</span> {s.text}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Options Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(item.options ?? []).map((opt: any, optIdx: number) => {
                        const isCorrect = (item.answer_labels ?? []).includes(String(opt.label).toUpperCase());
                        return (
                          <div
                            key={optIdx}
                            className={`p-3 rounded-xl border text-sm flex items-start gap-3 transition ${
                              isCorrect
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold"
                                : "bg-muted border-border text-foreground"
                            }`}
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                                isCorrect ? "bg-emerald-600 text-primary-foreground" : "bg-card border border-border text-foreground"
                              }`}
                            >
                              {opt.label}
                            </span>
                            <span className="leading-snug">{opt.text}</span>
                            {isCorrect && <Check size={16} className="text-emerald-700 ml-auto shrink-0 mt-0.5" />}
                          </div>
                        );
                      })}
                    </div>

                    {/* Source Fidelity Citation Block */}
                    {item.source_fidelity && (
                      <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/10 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-primary">
                          <BookOpen size={14} className="text-primary" />
                          <span>Source Fidelity Proof:</span>
                          <span className="font-normal text-primary">{item.source_fidelity.source}</span>
                          {item.source_fidelity.page && (
                            <span className="font-normal text-primary">• Page: {item.source_fidelity.page}</span>
                          )}
                          {item.source_fidelity.section && (
                            <span className="font-normal text-primary">• Section: {item.source_fidelity.section}</span>
                          )}
                        </div>
                        {item.source_fidelity.evidence && (
                          <div className="text-muted-foreground italic pl-5 border-l-2 border-primary/30 mt-1">
                            "{item.source_fidelity.evidence}"
                          </div>
                        )}
                      </div>
                    )}

                    {/* Rendered Structured Explanation */}
                    {item.explanation && (
                      <div className="p-4 rounded-xl border border-border bg-muted text-sm prose prose-slate max-w-none prose-table:border prose-th:bg-foreground prose-th:text-white prose-th:p-2 prose-td:p-2 prose-td:border">
                        <ReactMarkdown>{stripSourceCitation(item.explanation)}</ReactMarkdown>
                      </div>
                    )}

                    {/* Bottom Action Buttons Bar */}
                    <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleSetStatus(item.id, "approved")}
                          className={`gap-1 text-xs font-semibold ${
                            item.status === "approved"
                              ? "bg-emerald-600 text-primary-foreground"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                          }`}
                        >
                          <CheckCircle2 size={15} /> Approve
                        </Button>

                        <Button
                          size="sm"
                          onClick={() => handleSetStatus(item.id, "rejected")}
                          className={`gap-1 text-xs font-semibold ${
                            item.status === "rejected"
                              ? "bg-rose-700 text-primary-foreground"
                              : "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                          }`}
                        >
                          <XCircle size={15} /> Reject
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleSetStatus(item.id, "pending")}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          Reset to Pending
                        </Button>
                      </div>

                      <Button size="sm" variant="outline" onClick={() => openEdit(item)} className="gap-1.5 text-xs">
                        <Edit3 size={14} /> Edit Question
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Edit Modal */}
        <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">Edit Question & Explanation</DialogTitle>
              <DialogDescription>
                Modify question stem or fine-tune explanation markdown before importing.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold first-letter:uppercase text-muted-foreground">Question Stem</Label>
                <Textarea
                  rows={4}
                  value={editForm.stem}
                  onChange={(e) => setEditForm({ ...editForm, stem: e.target.value })}
                  className="font-sans text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold first-letter:uppercase text-muted-foreground">
                  Explanation Markdown
                </Label>
                <Textarea
                  rows={12}
                  value={editForm.explanation}
                  onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingItem(null)}>
                Cancel
              </Button>
              <Button onClick={saveEdit} disabled={busy} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
