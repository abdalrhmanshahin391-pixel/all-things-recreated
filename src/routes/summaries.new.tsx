import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { guardRedirect } from "@/lib/guard-redirect";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FileText,
  FileUp,
  Flag,
  Image as ImageIcon,
  Images,
  Type,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { generateSummary } from "@/lib/summaries.functions";
import { NEW as c } from "@/components/summary/copy";
import { Cover } from "@/components/summary/Cover";
import { LivePlate } from "@/components/summary/Plate";
import { plateFor } from "@/components/summary/plates";
import { SiteHeader } from "@/components/SiteHeader";
import { toast } from "sonner";
import { z } from "zod";
import "@/components/home/front/front.css";
import "@/components/summary/summary.css";

const SearchSchema = z.object({
  source: z.enum(["subject", "text", "photos", "pdf", "flags"]).optional(),
  courseId: z.string().optional(),
  subjectId: z.string().optional(),
});

export const Route = createFileRoute("/summaries/new")({
  head: () => ({ meta: [{ title: "New summary — AquaQBank" }] }),
  validateSearch: (s) => SearchSchema.parse(s),
  component: NewSummary,
});

type Source = "subject" | "text" | "photos" | "pdf" | "flags";

function NewSummary() {
  const { user, profile, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();
  useEffect(() => {
    if (!loading && (!user || !isAdmin)) guardRedirect(navigate);
  }, [loading, user, isAdmin, navigate]);
  const [step, setStep] = useState<1 | 2>(1);
  const [source, setSource] = useState<Source>(search.source ?? "subject");

  // step 1 data
  const [universityId, setUniversityId] = useState<string>("");
  const [courseId, setCourseId] = useState<string>(search.courseId ?? "");
  const [groupId, setGroupId] = useState<string>("");
  const [subjectId, setSubjectId] = useState<string>(search.subjectId ?? "");
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<
    { name: string; mimeType: string; base64: string; preview: string }[]
  >([]);
  const [pdfFile, setPdfFile] = useState<{ name: string; base64: string; sizeKb: number } | null>(
    null,
  );

  // step 2 data
  const [length, setLength] = useState<"short" | "standard" | "comprehensive">("standard");
  const [tone, setTone] = useState<"exam" | "concept" | "revision">("exam");
  const [provider, setProvider] = useState<"lovable" | "gemini">("gemini");
  const [titleOverride, setTitleOverride] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (profile?.full_name && !authorName) setAuthorName(profile.full_name);
  }, [profile, authorName]);

  const genFn = useServerFn(generateSummary);

  const { data: universities = [] } = useQuery({
    queryKey: ["sum-universities"],
    queryFn: async () => {
      const { data } = await supabase
        .from("universities")
        .select("id,name,short_name")
        .eq("is_active", true)
        .order("sort_order");
      return (data ?? []) as { id: string; name: string; short_name: string | null }[];
    },
  });

  const { data: courses = [] } = useQuery({
    queryKey: ["sum-courses", universityId],
    queryFn: async () => {
      let q = (supabase.from as any)("courses").select("id,title,year,university_id").order("year");
      if (universityId) q = q.eq("university_id", universityId);
      const { data } = await q;
      return (data ?? []) as {
        id: string;
        title: string;
        year: number;
        university_id: string | null;
      }[];
    },
  });
  const { data: groups = [] } = useQuery({
    queryKey: ["sum-groups", courseId],
    enabled: !!courseId,
    queryFn: async () => {
      const { data } = await (supabase.from as any)("subject_groups")
        .select("id,name")
        .eq("course_id", courseId)
        .order("sort_order");
      return (data ?? []) as { id: string; name: string }[];
    },
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["sum-subjects", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await (supabase.from as any)("subjects")
        .select("id,name")
        .eq("group_id", groupId)
        .order("sort_order");
      return (data ?? []) as { id: string; name: string }[];
    },
  });

  // If a subjectId is preselected via deep link, look up its group so the dropdowns resolve.
  useEffect(() => {
    if (!search.subjectId || groupId) return;
    (async () => {
      const { data } = await (supabase.from as any)("subjects")
        .select("id,group_id,subject_groups!inner(course_id)")
        .eq("id", search.subjectId)
        .maybeSingle();
      if (data) {
        if (!courseId) setCourseId(data.subject_groups?.course_id ?? "");
        setGroupId(data.group_id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.subjectId]);

  async function fileToBase64(f: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const s = String(r.result || "");
        const i = s.indexOf(",");
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      r.onerror = () => reject(r.error);
      r.readAsDataURL(f);
    });
  }

  async function handlePhotos(files: FileList | null) {
    if (!files) return;
    const arr = Array.from(files).slice(0, 10 - photos.length);
    const newOnes: typeof photos = [];
    for (const f of arr) {
      if (!f.type.startsWith("image/")) {
        toast.error(`${f.name} is not an image.`);
        continue;
      }
      if (f.size > 8 * 1024 * 1024) {
        toast.error(`${f.name} is over 8 MB.`);
        continue;
      }
      try {
        const b64 = await fileToBase64(f);
        newOnes.push({
          name: f.name,
          mimeType: f.type,
          base64: b64,
          preview: URL.createObjectURL(f),
        });
      } catch (err: any) {
        toast.error(`Failed to read ${f.name}: ${err?.message || "unknown error"}`);
      }
    }
    setPhotos((p) => [...p, ...newOnes].slice(0, 10));
  }

  async function handlePdf(file: File | null | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please upload a PDF file.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("PDF is over 20 MB.");
      return;
    }
    try {
      const b64 = await fileToBase64(file);
      setPdfFile({ name: file.name, base64: b64, sizeKb: Math.round(file.size / 1024) });
    } catch (err: any) {
      toast.error(`Failed to read PDF: ${err?.message || "unknown error"}`);
    }
  }

  function canNext() {
    if (source === "subject") return !!subjectId;
    if (source === "flags") return !!subjectId;
    if (source === "text") return text.trim().length >= 20;
    if (source === "pdf") return !!pdfFile;
    return photos.length > 0;
  }

  async function generate() {
    if (!canNext()) return;
    setGenerating(true);
    try {
      const base = {
        length,
        tone,
        authorName: authorName.trim() || undefined,
        titleOverride: titleOverride.trim() || undefined,
        provider,
      };
      let res;
      if (source === "subject")
        res = await genFn({ data: { kind: "subject", subjectId, ...base } });
      else if (source === "flags")
        res = await genFn({ data: { kind: "flags", subjectId, ...base } });
      else if (source === "text") res = await genFn({ data: { kind: "text", text, ...base } });
      else if (source === "pdf")
        res = await genFn({
          data: { kind: "pdf", pdfBase64: pdfFile!.base64, filename: pdfFile!.name, ...base },
        });
      else
        res = await genFn({
          data: {
            kind: "photos",
            images: photos.map((p) => ({ mimeType: p.mimeType, base64: p.base64 })),
            ...base,
          },
        });
      if (
        (res as any).providerUsed &&
        (res as any).providerRequested &&
        (res as any).providerUsed !== (res as any).providerRequested
      ) {
        toast.info("Used Lovable AI — no Gemini key saved.");
      } else {
        toast.success("Summary created!");
      }
      navigate({ to: "/summaries/$summaryId", params: { summaryId: res.id } });
    } catch (e: any) {
      toast.error(e?.message || "Failed to generate.");
    } finally {
      setGenerating(false);
    }
  }

  if (!loading && !user) {
    navigate({ to: "/login" });
    return null;
  }

  const fromTopic = source === "subject" || source === "flags";
  const topic = fromTopic ? subjects.find((s) => s.id === subjectId)?.name : undefined;
  const group = fromTopic ? groups.find((g) => g.id === groupId)?.name : undefined;
  const course = fromTopic ? courses.find((x) => x.id === courseId)?.title : undefined;
  const title = titleOverride.trim() || topic || "";
  const plate = plateFor(title, group, course);

  return (
    <div className="fp sm min-h-screen">
      <SiteHeader />
      <main className="fp-wrap sm-main">
        <Link to="/summaries" className="sm-back">
          <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
          {c.back}
        </Link>
        <div className="sm-make">
          <div>
            <ol className="sm-steps">
              {c.steps.map((name, i) => (
                <li
                  key={name}
                  aria-current={step === i + 1 ? "step" : undefined}
                  data-done={step > i + 1 || undefined}
                >
                  <i />
                  {name}
                </li>
              ))}
            </ol>
            <h1>{c.title[step - 1]}</h1>

            {step === 1 && (
              <>
                <div className="sm-chips" role="group" aria-label={c.steps[0]}>
                  {(Object.keys(c.sources) as Source[]).map((key) => {
                    const Icon = SOURCE_ICONS[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={source === key}
                        onClick={() => setSource(key)}
                      >
                        <Icon size={19} aria-hidden="true" />
                        {c.sources[key]}
                      </button>
                    );
                  })}
                </div>

                <div className="sm-fields">
                  {fromTopic && (
                    <>
                      {source === "flags" && <p className="sm-hint">{c.flagsNote}</p>}
                      <Select
                        label="University"
                        value={universityId}
                        onChange={(v) => {
                          setUniversityId(v);
                          setCourseId("");
                          setGroupId("");
                          setSubjectId("");
                        }}
                      >
                        <option value="">All universities</option>
                        {universities.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </Select>
                      <Select
                        label="Course"
                        value={courseId}
                        onChange={(v) => {
                          setCourseId(v);
                          setGroupId("");
                          setSubjectId("");
                        }}
                      >
                        <option value="">Choose a course</option>
                        {courses.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.title} (year {x.year})
                          </option>
                        ))}
                      </Select>
                      <div className="sm-halves">
                        <Select
                          label="Subject"
                          value={groupId}
                          onChange={(v) => {
                            setGroupId(v);
                            setSubjectId("");
                          }}
                          disabled={!courseId}
                        >
                          <option value="">
                            {courseId ? "Choose a subject" : "Choose a course first"}
                          </option>
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </Select>
                        <Select
                          label="Topic"
                          value={subjectId}
                          onChange={setSubjectId}
                          disabled={!groupId}
                        >
                          <option value="">
                            {groupId ? "Choose a topic" : "Choose a subject first"}
                          </option>
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </>
                  )}

                  {source === "text" && (
                    <label className="sm-field">
                      <span>Your text</span>
                      <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        rows={10}
                        placeholder="Paste pages of a book, lecture notes, or anything you study from."
                        className="sm-input"
                      />
                      <small>
                        {text.length.toLocaleString("en-US")} characters, at least 20 needed
                      </small>
                    </label>
                  )}

                  {source === "photos" && (
                    <>
                      <label className="sm-drop">
                        <Images size={34} strokeWidth={1.7} aria-hidden="true" />
                        <b>Choose photos of the pages</b>
                        <span className="sm-hint">Up to 10 photos, 8 MB each</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => handlePhotos(e.target.files)}
                        />
                      </label>
                      {photos.length > 0 && (
                        <ul className="sm-photos">
                          {photos.map((p, i) => (
                            <li key={p.preview}>
                              <img src={p.preview} alt={p.name} />
                              <button
                                type="button"
                                onClick={() => setPhotos((arr) => arr.filter((_, j) => j !== i))}
                                aria-label={`Remove ${p.name}`}
                              >
                                <X size={15} strokeWidth={2.6} aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}

                  {source === "pdf" && (
                    <>
                      {!pdfFile ? (
                        <label className="sm-drop">
                          <FileUp size={34} strokeWidth={1.7} aria-hidden="true" />
                          <b>Choose a PDF</b>
                          <span className="sm-hint">Up to 20 MB, every page is read</span>
                          <input
                            type="file"
                            accept="application/pdf,.pdf"
                            onChange={(e) => handlePdf(e.target.files?.[0])}
                          />
                        </label>
                      ) : (
                        <div className="sm-file">
                          <FileText size={26} strokeWidth={1.8} aria-hidden="true" />
                          <div>
                            <b>{pdfFile.name}</b>
                            <span className="sm-hint">
                              {pdfFile.sizeKb.toLocaleString("en-US")} KB, ready
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPdfFile(null)}
                            aria-label="Remove the PDF"
                          >
                            <X size={20} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      <p className="sm-hint">
                        Best for a textbook chapter, slides or a handout. Scanned pages work too.
                      </p>
                    </>
                  )}
                </div>

                <div className="sm-end">
                  <button
                    type="button"
                    className="fp-btn"
                    disabled={!canNext()}
                    onClick={() => setStep(2)}
                  >
                    {c.next}
                    <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="sm-fields">
                  <Choice
                    label="Length"
                    options={c.lengths}
                    value={length}
                    onChange={setLength}
                    disabled={generating}
                  />
                  <Choice
                    label="Made for"
                    options={c.tones}
                    value={tone}
                    onChange={setTone}
                    disabled={generating}
                  />
                  <Choice
                    label="Written by"
                    options={c.providers}
                    value={provider}
                    onChange={setProvider}
                    disabled={generating}
                  />
                  <div className="sm-halves">
                    <label className="sm-field">
                      <span>
                        Title <small>(optional)</small>
                      </span>
                      <input
                        value={titleOverride}
                        onChange={(e) => setTitleOverride(e.target.value)}
                        placeholder="Taken from the content"
                        className="sm-input"
                      />
                    </label>
                    <label className="sm-field">
                      <span>Your name</span>
                      <input
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder="Shown on the cover"
                        className="sm-input"
                      />
                    </label>
                  </div>
                </div>

                <div className="sm-end">
                  <button
                    type="button"
                    className="sm-quiet"
                    onClick={() => setStep(1)}
                    disabled={generating}
                  >
                    {c.previous}
                  </button>
                  <button
                    type="button"
                    className="fp-btn"
                    disabled={generating}
                    aria-busy={generating}
                    onClick={generate}
                  >
                    {generating ? c.making : c.make}
                  </button>
                  {generating && (
                    <p className="sm-hint" role="status">
                      {c.wait}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <aside className="sm-side">
            <div className="sm-stack">
              {Array.from({ length: SHEETS[length] }, (_, i) => SHEETS[length] - i).map((i) => (
                <i key={i} style={{ "--i": i } as CSSProperties} />
              ))}
              <Cover
                title={title || c.yourTitle}
                ghost={!title}
                subtitle={title ? course : undefined}
                plate={plate}
                foot={authorName}
                art={
                  // while it is written, its cover is drawn: about the twenty seconds it takes
                  generating ? <LivePlate file={plate.file} alt="" pace={0.2} /> : undefined
                }
              />
            </div>
            <p>
              {c.preview}. {c.lengths[length][1]}.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}

const SOURCE_ICONS = {
  subject: BookOpen,
  flags: Flag,
  text: Type,
  photos: ImageIcon,
  pdf: FileText,
};

/** How many sheets lie under the cover. */
const SHEETS = { short: 2, standard: 4, comprehensive: 8 };

function Select({
  label,
  value,
  onChange,
  disabled,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="sm-field">
      <span>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="sm-input"
      >
        {children}
      </select>
    </label>
  );
}

function Choice<K extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: Record<K, readonly [string, string]>;
  value: K;
  onChange: (v: K) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="sm-choice" disabled={disabled}>
      <legend>{label}</legend>
      {(Object.keys(options) as K[]).map((key) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          <span>
            <b>{options[key][0]}</b>
            <small>{options[key][1]}</small>
          </span>
        </button>
      ))}
    </fieldset>
  );
}
