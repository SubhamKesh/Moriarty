import { useCallback, useEffect, useState } from "react";
import "@fontsource/im-fell-english";
import {
  Gift,
  ShieldAlert,
  Save,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  Sliders,
  FileText,
  Users,
  Eye,
  Info,
  Share2,
  Maximize2,
  MessageCircle,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import ReferralDashboardModal from "@/modules/userPortal/ReferralDashboardModal";

const EDITORIAL_FONT = { fontFamily: '"IM Fell English", Georgia, serif' };

const DEFAULT_GUIDE_QUESTIONS = [
  {
    id: "q1",
    question: "What Are Benefit Points?",
    answer:
      "Benefit Points are your official referral score in Moriarty 2K27. They determine your standing on the Referral Leaderboard and unlock special event perks.",
  },
  {
    id: "q2",
    question: "How Do Benefit Points Increase?",
    answer:
      "Each verified referral fills 1 slot on your 5-step Benefit Bar. Once the bar hits 5/5, it resets to 0 and adds +1 Benefit Point — with no upper cap.",
  },
  {
    id: "q3",
    question: "What Happens When You Refer Friends?",
    answer:
      "Friends who sign up through your referral URL appear immediately under Invited Friends with their live registration stage. Once their payment is verified, the referral counts as successful.",
  },
];

const DEFAULT_SETTINGS = {
  isEnabled: true,
  isLeaderboardFrozen: false,
  referralsPerBenefitPoint: 5,
  requireReferrerPaid: true,
  blockSameTeam: true,
  flagSamePayer: true,
  blockDuplicatePhone: true,
  blockEmailAliasFarming: true,
  leaderboardLimit: 10,
  dashboardSubtitle:
    "Every 5 successful referrals resets the Benefit Bar to 0 and awards +1 Benefit Point on the leaderboard.",
  shareMessageTemplate:
    "Join me at Moriarty 2K27 Hackathon! Register using my referral link and let's build something unforgettable: {referralUrl}",
  benefitBarInfoText:
    "The Benefit Bar keeps increasing with each successful referral. On touching 5, the bar resets to 0 and your Benefit Points increase by +1 point.",
  whatIsBenefitPointsText: DEFAULT_GUIDE_QUESTIONS[0].answer,
  howPointsIncreaseText: DEFAULT_GUIDE_QUESTIONS[1].answer,
  whatHappensReferralText: DEFAULT_GUIDE_QUESTIONS[2].answer,
  guideQuestions: DEFAULT_GUIDE_QUESTIONS,
  top1RewardText:
    "Grand Ambassador Swag Kit, Certificate of Excellence & Stage Spotlight",
  top2RewardText: "Exclusive Moriarty Merch Pack & Runner-Up Certificate",
  top3RewardText: "Collector's Goodie Box & Merit Certificate",
  basicRulesText:
    "Self-referrals, same-team referrals, and duplicate accounts are disqualified. Only registrations with verified payment count toward the Benefit Bar. Ties in Benefit Points are broken by total successful referrals.",
};

const FILTERS = ["ALL", "FLAGGED", "CREDITED", "PENDING", "DISQUALIFIED"];

const PREVIEW_TABS = [
  { id: "benefit", label: "Benefit Bar (i)" },
  { id: "guide", label: "Guide & Top 3 (i)" },
  { id: "share", label: "Share Message" },
];

const SAMPLE_PREVIEW_DATA = {
  referralCode: "MOR-221B",
  stats: {
    totalReferrals: 9,
    successfulReferrals: 7,
    pendingReferrals: 2,
    rank: 2,
  },
  leaderboard: [
    {
      id: "lb-1",
      rank: 1,
      name: "Ananya Sen",
      college: "Jadavpur University",
      track: "Hardware Track",
      benefitPoints: 3,
      successfulReferrals: 17,
      isCurrentUser: false,
    },
    {
      id: "lb-2",
      rank: 2,
      name: "Rohan Chatterjee",
      college: "GCETTB Berhampore",
      track: "Software Track",
      benefitPoints: 1,
      successfulReferrals: 7,
      isCurrentUser: true,
    },
    {
      id: "lb-3",
      rank: 3,
      name: "Meera Nair",
      college: "IIEST Shibpur",
      track: "Hardware Track",
      benefitPoints: 1,
      successfulReferrals: 6,
      isCurrentUser: false,
    },
  ],
  invitedFriends: [
    {
      id: "inv-1",
      name: "Soham Das",
      college: "GCETTB Berhampore",
      track: "Software Track",
      state: "Fully Registered",
      successful: true,
    },
    {
      id: "inv-2",
      name: "Priya Mukherjee",
      college: "Kalyani Govt. Engg. College",
      track: "Hardware Track",
      state: "PPT Submitted",
      successful: true,
    },
    {
      id: "inv-3",
      name: "Arjun Paul",
      college: "MAKAUT Haringhata",
      track: "Software Track",
      state: "Payment Pending",
      successful: false,
    },
  ],
};

export default function ReferralDashboardPanel() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("ALL");
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [summary, setSummary] = useState({
    total: 0,
    credited: 0,
    pending: 0,
    disqualified: 0,
    flagged: 0,
  });
  const [referrals, setReferrals] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [previewTab, setPreviewTab] = useState("benefit");
  const [sampleSuccessful, setSampleSuccessful] = useState(7);
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);

  const loadData = useCallback(
    async (activeFilter = filter) => {
      setLoading(true);
      try {
        const res = await api.get("/superadmin/referrals", {
          query: { filter: activeFilter },
        });
        if (res?.settings) setSettings({ ...DEFAULT_SETTINGS, ...res.settings });
        if (res?.summary) setSummary(res.summary);
        setReferrals(Array.isArray(res?.referrals) ? res.referrals : []);
      } catch (err) {
        toast.error(err?.message || "Could not load referral dashboard data.");
      } finally {
        setLoading(false);
      }
    },
    [filter, toast]
  );

  useEffect(() => {
    loadData(filter);
  }, [filter, loadData]);

  const setField = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const guideQuestions = Array.isArray(settings.guideQuestions)
    ? settings.guideQuestions
    : DEFAULT_GUIDE_QUESTIONS;

  const updateGuideQuestion = (idx, field, value) => {
    setSettings((prev) => {
      const list = Array.isArray(prev.guideQuestions) ? [...prev.guideQuestions] : [...DEFAULT_GUIDE_QUESTIONS];
      list[idx] = { ...list[idx], [field]: value };
      return { ...prev, guideQuestions: list };
    });
  };

  const addGuideQuestion = () => {
    if (guideQuestions.length >= 12) return;
    setPreviewTab("guide");
    setSettings((prev) => {
      const list = Array.isArray(prev.guideQuestions) ? [...prev.guideQuestions] : [...DEFAULT_GUIDE_QUESTIONS];
      list.push({
        id: `q_${Date.now()}`,
        question: `New Question ${list.length + 1}`,
        answer: "",
      });
      return { ...prev, guideQuestions: list };
    });
  };

  const removeGuideQuestion = (idx) => {
    if (guideQuestions.length <= 1) return;
    setPreviewTab("guide");
    setSettings((prev) => {
      const list = Array.isArray(prev.guideQuestions) ? [...prev.guideQuestions] : [...DEFAULT_GUIDE_QUESTIONS];
      list.splice(idx, 1);
      return { ...prev, guideQuestions: list };
    });
  };

  const moveGuideQuestion = (idx, direction) => {
    const target = idx + direction;
    if (target < 0 || target >= guideQuestions.length) return;
    setPreviewTab("guide");
    setSettings((prev) => {
      const list = Array.isArray(prev.guideQuestions) ? [...prev.guideQuestions] : [...DEFAULT_GUIDE_QUESTIONS];
      const [moved] = list.splice(idx, 1);
      list.splice(target, 0, moved);
      return { ...prev, guideQuestions: list };
    });
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.put("/superadmin/referrals/settings", settings);
      if (updated) setSettings({ ...DEFAULT_SETTINGS, ...updated });
      toast.success("Modular referral settings saved.");
    } catch (err) {
      toast.error(err?.message || "Failed to save referral settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleModerate = async (referralId, status) => {
    setBusyId(`ref-${referralId}`);
    try {
      await api.post(`/superadmin/referrals/${referralId}/status`, {
        status,
        reason: status === "DISQUALIFIED" ? "ADMIN_DISQUALIFIED" : null,
      });
      toast.success(`Referral marked as ${status}.`);
      await loadData(filter);
    } catch (err) {
      toast.error(err?.message || "Could not update referral status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBan = async (referrer) => {
    setBusyId(`ban-${referrer.id}`);
    try {
      const nextBan = !referrer.isBanned;
      await api.post(`/superadmin/referrals/users/${referrer.id}/ban`, {
        isBanned: nextBan,
        reason: nextBan ? "Disqualified by Super Admin for referral abuse" : null,
      });
      toast.success(nextBan ? `Banned ${referrer.name} from referrals.` : `Unbanned ${referrer.name}.`);
      await loadData(filter);
    } catch (err) {
      toast.error(err?.message || "Could not update referrer ban status.");
    } finally {
      setBusyId(null);
    }
  };

  const referralsPerPoint = Math.max(1, Number(settings.referralsPerBenefitPoint || 5));
  const previewPoints = Math.floor(sampleSuccessful / referralsPerPoint);
  const previewCycle = sampleSuccessful % referralsPerPoint;
  const previewRemaining = referralsPerPoint - previewCycle;
  const sampleUrl = `${typeof window !== "undefined" ? window.location.origin : "https://moriarty2k27.in"}/register?ref=MOR-221B`;
  const previewShareMessage = String(settings.shareMessageTemplate || "").includes("{referralUrl}")
    ? settings.shareMessageTemplate.replace(/\{referralUrl\}/g, sampleUrl)
    : `${settings.shareMessageTemplate} ${sampleUrl}`;

  const modalPreviewData = {
    ...SAMPLE_PREVIEW_DATA,
    stats: {
      ...SAMPLE_PREVIEW_DATA.stats,
      totalReferrals: sampleSuccessful + 2,
      successfulReferrals: sampleSuccessful,
      pendingReferrals: 2,
    },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-[0.22em] text-tape">
            <Gift className="size-3.5" /> Modular Control Center
          </p>
          <h2 className="mt-1 font-display text-2xl text-chalk">Referral Dashboard</h2>
          <p className="mt-0.5 text-xs text-muted">
            Configure Benefit Points rules, anti-abuse guards, editable guide/reward copy, preview live changes, and review flagged referrals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFullPreviewOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-tape/60 bg-tape/15 px-3 py-1.5 font-display text-xs uppercase tracking-wider text-tape transition hover:bg-tape/25"
          >
            <Eye className="size-3.5" />
            Full Modal Live View
          </button>
          <button
            type="button"
            onClick={() => loadData(filter)}
            disabled={loading}
            className={buttonClasses("ghost", "inline-flex items-center gap-1.5 text-xs")}
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-sm border border-[#c8b183]/25 bg-board p-4">
          <p className="font-display text-[11px] uppercase tracking-widest text-muted">Total</p>
          <p className="mt-1 font-display text-2xl text-chalk">{summary.total}</p>
        </div>
        <div className="rounded-sm border border-emerald-500/35 bg-board p-4">
          <p className="font-display text-[11px] uppercase tracking-widest text-emerald-300">Credited</p>
          <p className="mt-1 font-display text-2xl text-emerald-300">{summary.credited}</p>
        </div>
        <div className="rounded-sm border border-tape/35 bg-board p-4">
          <p className="font-display text-[11px] uppercase tracking-widest text-tape">Pending Payment</p>
          <p className="mt-1 font-display text-2xl text-tape">{summary.pending}</p>
        </div>
        <div className="rounded-sm border border-amber-500/40 bg-board p-4">
          <p className="font-display text-[11px] uppercase tracking-widest text-amber-300">Fraud Flagged</p>
          <p className="mt-1 font-display text-2xl text-amber-300">{summary.flagged}</p>
        </div>
        <div className="rounded-sm border border-evidence/40 bg-board p-4">
          <p className="font-display text-[11px] uppercase tracking-widest text-evidence-glow">Disqualified</p>
          <p className="mt-1 font-display text-2xl text-evidence-glow">{summary.disqualified}</p>
        </div>
      </div>

      {/* Modular Settings Form */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Logic & Anti-Abuse Controls */}
        <div className="rounded-sm border border-[#c8b183]/30 bg-board p-5">
          <div className="flex items-center gap-2 border-b border-chalk/10 pb-3">
            <Sliders className="size-4 text-tape" />
            <h3 className="font-display text-base text-chalk">
              Modular Rules &amp; Anti-Abuse Controls
            </h3>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={settings.isEnabled}
                onChange={(e) => setField("isEnabled", e.target.checked)}
                className="mt-0.5 accent-evidence"
              />
              <span>
                <strong className="block text-chalk">Enable Referral System</strong>
                <span className="text-muted">Allow participants to earn &amp; track referrals.</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={settings.isLeaderboardFrozen}
                onChange={(e) => setField("isLeaderboardFrozen", e.target.checked)}
                className="mt-0.5 accent-evidence"
              />
              <span>
                <strong className="block text-chalk">Freeze Leaderboard</strong>
                <span className="text-muted">Lock rankings before final prize announcement.</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={settings.requireReferrerPaid}
                onChange={(e) => setField("requireReferrerPaid", e.target.checked)}
                className="mt-0.5 accent-evidence"
              />
              <span>
                <strong className="block text-chalk">Require Referrer Paid</strong>
                <span className="text-muted">Block unpaid ghost accounts from ranking Top 3.</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={settings.blockSameTeam}
                onChange={(e) => setField("blockSameTeam", e.target.checked)}
                className="mt-0.5 accent-evidence"
              />
              <span>
                <strong className="block text-chalk">Block Same-Team Referrals</strong>
                <span className="text-muted">Disqualify if referrer &amp; invitee share a team.</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={settings.flagSamePayer}
                onChange={(e) => setField("flagSamePayer", e.target.checked)}
                className="mt-0.5 accent-evidence"
              />
              <span>
                <strong className="block text-chalk">Flag Same Bank / UTR</strong>
                <span className="text-muted">Flag referrals paid by the referrer&apos;s account.</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={settings.blockDuplicatePhone}
                onChange={(e) => setField("blockDuplicatePhone", e.target.checked)}
                className="mt-0.5 accent-evidence"
              />
              <span>
                <strong className="block text-chalk">Block Duplicate Phones</strong>
                <span className="text-muted">Reject repeated 10-digit phone numbers.</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/70 p-3 text-xs">
              <input
                type="checkbox"
                checked={settings.blockEmailAliasFarming}
                onChange={(e) => setField("blockEmailAliasFarming", e.target.checked)}
                className="mt-0.5 accent-evidence"
              />
              <span>
                <strong className="block text-chalk">Block Gmail +Alias Farming</strong>
                <span className="text-muted">Catch dot &amp; +tag Gmail alias duplicates.</span>
              </span>
            </label>

            <div className="rounded-sm border border-chalk/10 bg-ink/70 p-3">
              <label className="block font-display text-[11px] uppercase tracking-wider text-tape">
                Referrals per Benefit Point
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={settings.referralsPerBenefitPoint}
                onChange={(e) => setField("referralsPerBenefitPoint", Number(e.target.value) || 5)}
                className="mt-1.5 w-full rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>

            <div className="rounded-sm border border-chalk/10 bg-ink/70 p-3">
              <label className="block font-display text-[11px] uppercase tracking-wider text-tape">
                Leaderboard Size Limit
              </label>
              <input
                type="number"
                min={3}
                max={50}
                value={settings.leaderboardLimit}
                onChange={(e) => setField("leaderboardLimit", Number(e.target.value) || 10)}
                className="mt-1.5 w-full rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Editable UI Copy + Live View Window */}
        <div className="grid items-start gap-5 xl:grid-cols-12">
          {/* Left: Editable Copy & Rewards */}
          <div className="rounded-sm border border-[#c8b183]/30 bg-board p-5 xl:col-span-7">
            <div className="flex items-center gap-2 border-b border-chalk/10 pb-3">
              <FileText className="size-4 text-tape" />
              <h3 className="font-display text-base text-chalk">
                Editable Referral UI Copy, Share Message &amp; Top 3 Rewards
              </h3>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs uppercase text-muted">Dashboard Subtitle</label>
                <input
                  type="text"
                  value={settings.dashboardSubtitle}
                  onFocus={() => setPreviewTab("benefit")}
                  onChange={(e) => setField("dashboardSubtitle", e.target.value)}
                  className="w-full rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase text-muted">
                  Share Message Template (use {"{referralUrl}"})
                </label>
                <input
                  type="text"
                  value={settings.shareMessageTemplate}
                  onFocus={() => setPreviewTab("share")}
                  onChange={(e) => setField("shareMessageTemplate", e.target.value)}
                  className="w-full rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs uppercase text-muted">
                  Benefit Bar Info (i) Tooltip Text
                </label>
                <textarea
                  rows={2}
                  value={settings.benefitBarInfoText}
                  onFocus={() => setPreviewTab("benefit")}
                  onChange={(e) => setField("benefitBarInfoText", e.target.value)}
                  className="w-full rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
                />
              </div>

              {/* Dynamic Guide Questions (i Button) */}
              <div className="space-y-3 rounded-sm border border-tape/30 bg-ink/55 p-3.5 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-tape">
                      Top-Right (i) Guide Questions
                    </p>
                    <span className="rounded-sm border border-tape/40 bg-tape/15 px-2 py-0.5 font-display text-[10px] text-tape">
                      {guideQuestions.length} / 12
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={guideQuestions.length >= 12}
                    onClick={addGuideQuestion}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-tape/60 bg-tape/15 px-2.5 py-1 font-display text-[10px] uppercase tracking-wider text-tape transition hover:bg-tape/25 disabled:opacity-40"
                  >
                    <Plus className="size-3" /> Add Question
                  </button>
                </div>

                <div className="space-y-3">
                  {guideQuestions.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="rounded-sm border border-chalk/15 bg-board/90 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="font-display text-[10px] uppercase tracking-widest text-muted">
                          Question #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveGuideQuestion(idx, -1)}
                            title="Move up"
                            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-sm border border-chalk/15 bg-ink text-muted transition hover:border-tape hover:text-chalk disabled:opacity-35"
                          >
                            <ArrowUp className="size-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === guideQuestions.length - 1}
                            onClick={() => moveGuideQuestion(idx, 1)}
                            title="Move down"
                            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-sm border border-chalk/15 bg-ink text-muted transition hover:border-tape hover:text-chalk disabled:opacity-35"
                          >
                            <ArrowDown className="size-3" />
                          </button>
                          <button
                            type="button"
                            disabled={guideQuestions.length <= 1}
                            onClick={() => removeGuideQuestion(idx)}
                            title="Remove question"
                            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-sm border border-evidence/40 bg-evidence/15 text-evidence-glow transition hover:bg-evidence/30 disabled:opacity-35"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="Question heading..."
                        value={item.question}
                        onFocus={() => setPreviewTab("guide")}
                        onChange={(e) => updateGuideQuestion(idx, "question", e.target.value)}
                        className="mb-2 w-full rounded-sm border border-chalk/15 bg-ink px-3 py-1.5 text-sm font-medium text-tape focus:border-tape focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        placeholder="Answer text..."
                        value={item.answer}
                        onFocus={() => setPreviewTab("guide")}
                        onChange={(e) => updateGuideQuestion(idx, "answer", e.target.value)}
                        className="w-full rounded-sm border border-chalk/15 bg-ink px-3 py-1.5 text-sm text-chalk focus:border-tape focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase text-[#f5c84c]">
                  #1 Gold Rank Reward
                </label>
                <input
                  type="text"
                  value={settings.top1RewardText}
                  onFocus={() => setPreviewTab("guide")}
                  onChange={(e) => setField("top1RewardText", e.target.value)}
                  className="w-full rounded-sm border border-[#f5c84c]/40 bg-ink px-3 py-2 text-sm text-chalk focus:border-[#f5c84c] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase text-[#cbd5e1]">
                  #2 Silver Rank Reward
                </label>
                <input
                  type="text"
                  value={settings.top2RewardText}
                  onFocus={() => setPreviewTab("guide")}
                  onChange={(e) => setField("top2RewardText", e.target.value)}
                  className="w-full rounded-sm border border-[#cbd5e1]/40 bg-ink px-3 py-2 text-sm text-chalk focus:border-[#cbd5e1] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase text-[#d98a4e]">
                  #3 Bronze Rank Reward
                </label>
                <input
                  type="text"
                  value={settings.top3RewardText}
                  onFocus={() => setPreviewTab("guide")}
                  onChange={(e) => setField("top3RewardText", e.target.value)}
                  className="w-full rounded-sm border border-[#d98a4e]/40 bg-ink px-3 py-2 text-sm text-chalk focus:border-[#d98a4e] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase text-muted">Basic Rules Footer</label>
                <input
                  type="text"
                  value={settings.basicRulesText}
                  onFocus={() => setPreviewTab("guide")}
                  onChange={(e) => setField("basicRulesText", e.target.value)}
                  className="w-full rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[#f0dc82] bg-[#e2cc72] px-5 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#120d0e] transition hover:bg-[#edd989] disabled:opacity-60"
              >
                <Save className="size-4" />
                {saving ? "Saving..." : "Save Modular Settings"}
              </button>
            </div>
          </div>

          {/* Right: Live View Window */}
          <div className="rounded-sm border border-tape/45 bg-[#150e10] shadow-[0_0_32px_rgba(0,0,0,0.5)] xl:sticky xl:top-4 xl:col-span-5">
            {/* Live Window Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c8b183]/25 bg-[#1a1114] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="inline-block size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                <p className="font-display text-xs uppercase tracking-[0.2em] text-tape">
                  Live Participant View
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFullPreviewOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-paper/25 bg-ink/80 px-2.5 py-1 font-display text-[10px] uppercase tracking-wider text-paper transition hover:border-tape hover:text-tape"
              >
                <Maximize2 className="size-3" /> Expand Modal
              </button>
            </div>

            {/* Preview Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-chalk/10 bg-ink/60 px-4 py-2.5">
              {PREVIEW_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewTab(tab.id)}
                  className={`cursor-pointer rounded-sm border px-2.5 py-1 font-display text-[10px] uppercase tracking-wider transition ${
                    previewTab === tab.id
                      ? "border-tape bg-tape text-[#120d0e] font-bold"
                      : "border-chalk/15 bg-board text-paper/80 hover:border-tape/50 hover:text-chalk"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Live Rendered Surface */}
            <div className="space-y-3.5 p-4" style={EDITORIAL_FONT}>
              {/* Banners reflecting live toggles */}
              {!settings.isEnabled && (
                <div className="rounded-sm border border-evidence/50 bg-[#240b0d] px-3 py-2 text-xs text-paper">
                  The referral program is currently paused by the organisers.
                </div>
              )}
              {settings.isLeaderboardFrozen && (
                <div className="rounded-sm border border-tape/50 bg-tape/10 px-3 py-2 text-xs text-tape">
                  Leaderboard rankings are currently frozen by the organisers ahead of final announcements.
                </div>
              )}

              {/* Tab 1: Header + Benefit Bar + Benefit Bar (i) */}
              {previewTab === "benefit" && (
                <div className="space-y-3.5">
                  <div className="rounded-sm border border-[#c8b183]/25 bg-[#1a1114] p-3.5">
                    <p className="inline-flex items-center gap-1.5 font-display text-[10px] uppercase tracking-[0.22em] text-tape">
                      <Gift className="size-3" /> Referral Network
                    </p>
                    <h4 className="mt-0.5 font-display text-lg text-chalk">Referral Dashboard</h4>
                    <p className="mt-0.5 text-xs leading-relaxed text-paper/85">
                      {settings.dashboardSubtitle}
                    </p>
                  </div>

                  <div className="rounded-sm border border-tape/45 bg-board p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-display text-xs uppercase tracking-[0.18em] text-tape">
                            Benefit Bar
                          </p>
                          <span className="inline-flex size-5 items-center justify-center rounded-sm border border-tape bg-tape text-[#120d0e]">
                            <Info className="size-3" />
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-paper/85">
                          {previewRemaining} more successful referral{previewRemaining === 1 ? "" : "s"} needed for{" "}
                          <span className="font-display text-tape">+1 Benefit Point</span>
                        </p>
                      </div>
                      <span className="rounded-sm border border-tape/60 bg-tape/15 px-2 py-0.5 font-display text-[10px] uppercase tracking-widest text-tape">
                        {previewCycle} / {referralsPerPoint} · {previewPoints} {previewPoints === 1 ? "Pt" : "Pts"}
                      </span>
                    </div>

                    <div className="mt-2.5 rounded-sm border border-tape/45 bg-ink/85 px-3 py-2 text-xs leading-relaxed text-paper/90">
                      {settings.benefitBarInfoText}
                    </div>

                    <div
                      className="mt-3 grid gap-1.5"
                      style={{
                        gridTemplateColumns: `repeat(${Math.min(referralsPerPoint, 10)}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: Math.min(referralsPerPoint, 10) }, (_, idx) => {
                        const filled = idx < previewCycle;
                        return (
                          <div key={idx} className="space-y-1">
                            <div
                              className={`h-2.5 w-full rounded-sm border ${
                                filled
                                  ? "border-tape/80 bg-gradient-to-r from-evidence to-tape"
                                  : "border-paper/15 bg-ink"
                              }`}
                            />
                            <p className="text-center font-display text-[10px] text-paper/75">
                              {idx + 1}/{referralsPerPoint}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Interactive simulator slider */}
                    <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-chalk/10 pt-2.5 font-sans">
                      <label className="text-[11px] text-muted">
                        Test referrals: <strong className="text-chalk">{sampleSuccessful}</strong>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(15, referralsPerPoint * 3)}
                        value={sampleSuccessful}
                        onChange={(e) => setSampleSuccessful(Number(e.target.value))}
                        className="w-32 accent-tape"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Top-Right Guide (i) & Top 3 Rewards */}
              {previewTab === "guide" && (
                <div className="space-y-3 rounded-sm border border-tape/55 bg-[#1d1412] p-3.5">
                  <div className="border-b border-tape/25 pb-2">
                    <p className="inline-flex items-center gap-1.5 font-display text-[10px] uppercase tracking-[0.2em] text-tape">
                      <Info className="size-3" /> Referral Guide &amp; Rules
                    </p>
                    <h4 className="mt-0.5 font-display text-base text-chalk">
                      How Benefit Points &amp; Referrals Work
                    </h4>
                  </div>

                  <div className="space-y-2.5">
                    {guideQuestions.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="rounded-sm border border-paper/15 bg-board/90 p-2.5"
                      >
                        <p className="font-display text-xs text-tape">
                          {item.question || `Question ${idx + 1}`}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-paper/90">
                          {item.answer || "Enter an answer on the left to preview it live..."}
                        </p>
                      </div>
                    ))}
                    <div className="rounded-sm border border-paper/15 bg-board/90 p-2.5">
                      <p className="font-display text-xs text-tape">What Do the Top 3 Receive?</p>
                      <ul className="mt-1 space-y-1 text-xs text-paper/90">
                        <li>
                          <span className="font-display text-[#f5c84c]">#1 Rank:</span>{" "}
                          {settings.top1RewardText}
                        </li>
                        <li>
                          <span className="font-display text-[#f1f5f9]">#2 Rank:</span>{" "}
                          {settings.top2RewardText}
                        </li>
                        <li>
                          <span className="font-display text-[#f0a56b]">#3 Rank:</span>{" "}
                          {settings.top3RewardText}
                        </li>
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-sm border border-paper/15 bg-ink/70 px-3 py-2 text-xs text-paper/85">
                    <span className="font-display text-[10px] uppercase tracking-wider text-tape">
                      Basic Rules:{" "}
                    </span>
                    {settings.basicRulesText}
                  </div>
                </div>
              )}

              {/* Tab 3: Share Referral URL & Message Preview */}
              {previewTab === "share" && (
                <div className="space-y-3 rounded-sm border border-[#c8b183]/30 bg-board p-3.5">
                  <p className="font-display text-xs uppercase tracking-[0.2em] text-tape">
                    Share Your Referral URL
                  </p>
                  <div className="flex flex-col gap-2">
                    <div className="truncate rounded-sm border border-paper/20 bg-ink px-3 py-2 font-display text-xs text-chalk">
                      {sampleUrl}
                    </div>
                    <button
                      type="button"
                      disabled={!settings.isEnabled}
                      className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-[#f0dc82] bg-[#e2cc72] px-4 py-2 font-display text-xs font-bold tracking-wider text-[#120d0e] disabled:opacity-50"
                    >
                      <Share2 className="size-3.5" />
                      Share Referral URL
                    </button>
                  </div>

                  <div className="rounded-sm border border-tape/35 bg-ink/85 p-3">
                    <p className="font-display text-[10px] uppercase tracking-[0.18em] text-tape">
                      Ready-to-Share Message
                    </p>
                    <p className="mt-1.5 rounded-sm border border-paper/15 bg-board/90 px-3 py-2 text-xs leading-relaxed text-chalk">
                      {previewShareMessage}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(previewShareMessage)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm border border-emerald-400/50 bg-emerald-950/45 px-2.5 py-0.5 font-display text-[10px] text-emerald-200 transition hover:bg-emerald-950/75"
                      >
                        <MessageCircle className="size-3" /> WhatsApp
                      </a>
                      <a
                        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(previewShareMessage)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center rounded-sm border border-paper/30 bg-board px-2.5 py-0.5 font-display text-[10px] text-chalk transition hover:border-paper/60"
                      >
                        X / Twitter
                      </a>
                      <a
                        href={`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(previewShareMessage)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center rounded-sm border border-sky-400/45 bg-sky-950/40 px-2.5 py-0.5 font-display text-[10px] text-sky-200 transition hover:bg-sky-950/65"
                      >
                        LinkedIn
                      </a>
                    </div>
                  </div>
                </div>
              )}

              <p className="font-sans text-[11px] text-muted">
                Changes update live here as you edit. Click <strong className="text-chalk">Save Modular Settings</strong> to publish to participants.
              </p>
            </div>
          </div>
        </div>
      </form>

      {/* Referral Ledger & Anti-Abuse Moderation */}
      <div className="rounded-sm border border-[#c8b183]/30 bg-board p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-chalk/10 pb-3">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-tape" />
            <h3 className="font-display text-base text-chalk">
              Referral Ledger &amp; Fraud Review
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, team..."
                className="w-52 rounded-sm border border-chalk/15 bg-ink py-1 pl-8 pr-2.5 text-xs text-chalk placeholder:text-muted focus:border-tape focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`cursor-pointer rounded-sm border px-2.5 py-1 font-display text-[10px] uppercase tracking-wider transition ${
                  filter === f
                    ? "border-tape bg-tape/20 text-tape"
                    : "border-chalk/15 bg-ink text-muted hover:text-chalk"
                }`}
              >
                {f}
              </button>
            ))}
            </div>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-muted">Loading referral ledger...</p>
        ) : (() => {
          const q = searchQuery.trim().toLowerCase();
          const filteredReferrals = q
            ? referrals.filter((r) =>
                [
                  r.referrer?.name,
                  r.referrer?.email,
                  r.referred?.name,
                  r.referred?.email,
                  r.referred?.college,
                  r.referred?.teamName,
                ]
                  .filter(Boolean)
                  .some((v) => String(v).toLowerCase().includes(q))
              )
            : referrals;
          if (filteredReferrals.length === 0) {
            return (
              <p className="py-8 text-center text-xs text-muted">
                No referral records match the selected filter{q ? " or search query" : ""}.
              </p>
            );
          }
          return (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-chalk/10 font-display text-[10px] uppercase tracking-wider text-muted">
                  <th className="py-2 pr-3">Referrer</th>
                  <th className="py-2 pr-3">Referred Participant</th>
                  <th className="py-2 pr-3">Payment / Team</th>
                  <th className="py-2 pr-3">Status &amp; Flags</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chalk/10">
                {filteredReferrals.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="py-3 pr-3">
                      <p className="font-medium text-chalk">{r.referrer.name}</p>
                      <p className="text-[11px] text-muted">{r.referrer.email}</p>
                      {r.referrer.isBanned && (
                        <span className="mt-1 inline-block rounded-sm border border-evidence/60 bg-evidence/20 px-1.5 py-0.5 font-display text-[9px] uppercase text-evidence-glow">
                          Banned
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-chalk">{r.referred.name}</p>
                      {r.referred.email && (
                        <p className="text-[11px] text-tape/90">{r.referred.email}</p>
                      )}
                      <p className="text-[11px] text-muted">
                        {r.referred.college} · {r.referred.track}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="text-chalk">{r.referred.teamName}</p>
                      <p className="text-[11px] text-muted">Pay: {r.referred.paymentStatus}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-block rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${
                          r.status === "CREDITED"
                            ? "border-emerald-500/40 bg-emerald-950/35 text-emerald-300"
                            : r.status === "DISQUALIFIED"
                              ? "border-evidence/50 bg-evidence/15 text-evidence-glow"
                              : "border-tape/40 bg-tape/15 text-tape"
                        }`}
                      >
                        {r.status}
                      </span>
                      {(r.fraudFlag || r.disqualificationReason) && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-300">
                          <ShieldAlert className="size-3" />
                          {r.fraudFlag || r.disqualificationReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {r.status !== "CREDITED" && (
                          <button
                            type="button"
                            disabled={busyId === `ref-${r.id}`}
                            onClick={() => handleModerate(r.id, "CREDITED")}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-emerald-500/40 bg-emerald-950/30 px-2 py-1 font-display text-[10px] text-emerald-300 hover:bg-emerald-950/60 disabled:opacity-50"
                          >
                            <CheckCircle2 className="size-3" /> Credit
                          </button>
                        )}
                        {r.status !== "DISQUALIFIED" && (
                          <button
                            type="button"
                            disabled={busyId === `ref-${r.id}`}
                            onClick={() => handleModerate(r.id, "DISQUALIFIED")}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-evidence/50 bg-evidence/15 px-2 py-1 font-display text-[10px] text-evidence-glow hover:bg-evidence/25 disabled:opacity-50"
                          >
                            <XCircle className="size-3" /> Disqualify
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === `ban-${r.referrer.id}`}
                          onClick={() => handleToggleBan(r.referrer)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-chalk/20 bg-ink px-2 py-1 font-display text-[10px] text-muted hover:border-tape hover:text-chalk disabled:opacity-50"
                        >
                          {r.referrer.isBanned ? (
                            <>
                              <RotateCcw className="size-3" /> Unban
                            </>
                          ) : (
                            <>
                              <Ban className="size-3" /> Ban
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          );
        })()}
      </div>

      {/* Full Participant Modal Live Preview */}
      <ReferralDashboardModal
        open={fullPreviewOpen}
        onClose={() => setFullPreviewOpen(false)}
        previewSettings={settings}
        previewData={modalPreviewData}
      />
    </div>
  );
}
