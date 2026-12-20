import { useCallback, useEffect, useState } from "react";
import { Download, Upload, Save, Trophy, Video, MapPin, CheckCircle2, Mail, Trash2 } from "lucide-react";
import { api, buildUrl } from "@/lib/apiClient";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";

const EMPTY_SETTINGS = {
  round2SelectedMessage: "",
  round2EvalLinkLabel: "Join Online Evaluation",
  round2HardwareEvalLinkUrl: "",
  round2SoftwareEvalLinkUrl: "",
  round2DemoVideoTitle: "Round 2 Evaluation Demo & Briefing",
  round2DemoVideoUrl: "",
  round2NotSelectedMessage: "",
  offlineSelectedMessage: "",
  offlineNotSelectedMessage: "",
  finalResultsPublished: false,
  finalRank1CongratsTitle: "1st Place — MORIARTY 2027 Champion!",
  finalRank1CongratsMessage: "",
  finalRank2CongratsTitle: "2nd Place — 1st Runner-Up!",
  finalRank2CongratsMessage: "",
  finalRank3CongratsTitle: "3rd Place — 2nd Runner-Up!",
  finalRank3CongratsMessage: "",
  finalNotSelectedMessage: "",
};

export default function RoundResultsControlPanel() {
  const toast = useToast();
  const [tab, setTab] = useState("step4"); // step4 | step5 | step6
  const [lbTrackTab, setLbTrackTab] = useState("SOFTWARE"); // SOFTWARE | HARDWARE
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [savedSnapshot, setSavedSnapshot] = useState(JSON.stringify(EMPTY_SETTINGS));
  const [leaderboard, setLeaderboard] = useState([]);
  const [roundTeams, setRoundTeams] = useState([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const [notifyEmailsOnSave, setNotifyEmailsOnSave] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [deleteLbTarget, setDeleteLbTarget] = useState(null); // null | { mode: "single", entry } | { mode: "all" }
  const [deletingLb, setDeletingLb] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/superadmin/round-progression");
      if (res?.settings) {
        const hydrated = {
          ...EMPTY_SETTINGS,
          ...res.settings,
          round2HardwareEvalLinkUrl: res.settings.round2HardwareEvalLinkUrl || "",
          round2SoftwareEvalLinkUrl: res.settings.round2SoftwareEvalLinkUrl || "",
          round2DemoVideoUrl: res.settings.round2DemoVideoUrl || "",
        };
        setSettings(hydrated);
        setSavedSnapshot(JSON.stringify(hydrated));
      }
      setLeaderboard(res?.leaderboard || []);
      setRoundTeams(res?.roundTeams || []);
    } catch (err) {
      toast.error(err.message || "Could not load round progression settings.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveSettings = async (e, { resendFinalEmails = false } = {}) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const res = await api.put("/superadmin/round-progression", {
        ...settings,
        round2HardwareEvalLinkUrl: settings.round2HardwareEvalLinkUrl.trim() || null,
        round2SoftwareEvalLinkUrl: settings.round2SoftwareEvalLinkUrl.trim() || null,
        round2DemoVideoUrl: settings.round2DemoVideoUrl.trim() || null,
        notifyByEmail: notifyEmailsOnSave,
        resendFinalEmails,
      });
      toast.success(
        res?.emailsQueued
          ? "Saved! Automated Step 6 result emails are being sent to ranked teams."
          : "Round progression & result settings saved."
      );
      await load();
    } catch (err) {
      toast.error(err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleAdvanceOffline = async (targetStage) => {
    if (selectedTeamIds.length === 0) {
      toast.error("Select at least one team first.");
      return;
    }
    setAdvancing(true);
    try {
      await api.post("/superadmin/rounds/advance", {
        teamIds: selectedTeamIds,
        stageStatus: targetStage,
        notifyByEmail: true,
      });
      toast.success(
        `Updated ${selectedTeamIds.length} team(s) to ${targetStage} and queued automated result emails.`
      );
      setSelectedTeamIds([]);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not update team stages.");
    } finally {
      setAdvancing(false);
    }
  };

  const handleDownloadTemplate = () => {
    window.open(buildUrl("/superadmin/leaderboard/template"), "_blank", "noopener,noreferrer");
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const csvText = await file.text();
      const res = await api.post("/superadmin/leaderboard/import", { csvText });
      toast.success(
        `Imported ${res?.importedCount || 0} scores (Software: ${res?.softwareCount || 0}, Hardware: ${res?.hardwareCount || 0}).`
      );
      await load();
    } catch (err) {
      toast.error(err.message || "CSV import failed.");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const confirmDeleteLeaderboard = async () => {
    if (!deleteLbTarget || deletingLb) return;
    setDeletingLb(true);
    try {
      if (deleteLbTarget.mode === "all") {
        await api.delete("/superadmin/leaderboard");
        toast.success("Final leaderboard cleared from database.");
      } else {
        const entry = deleteLbTarget.entry;
        await api.delete(`/superadmin/leaderboard/${entry.teamId}`);
        toast.success(`Removed ${entry.teamName} from final leaderboard.`);
      }
      setDeleteLbTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not delete leaderboard entry.");
    } finally {
      setDeletingLb(false);
    }
  };

  const toggleTeam = (id) => {
    setSelectedTeamIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredLeaderboard = leaderboard.filter((r) => r.track === lbTrackTab);
  const hasUnsavedChanges = !loading && JSON.stringify(settings) !== savedSnapshot;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-xs uppercase tracking-[0.25em] text-tape">
            Super Admin Exclusive
          </p>
          <h1 className="mt-1 font-display text-2xl text-chalk">
            Rounds & Final Results Control
          </h1>
          <p className="mt-1 text-xs text-muted">
            Manage Step 4 (Per-Track Online Eval), Step 5 (GCETTB Offline Round + Emails), and Step 6 (Track-Scoped Top 20 Leaderboard & 1st/2nd/3rd Place Messages).
          </p>
        </div>

        <div className="flex items-center gap-3">
          {hasUnsavedChanges && (
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-amber-500/50 bg-amber-950/40 px-2.5 py-1 font-display text-[11px] uppercase text-tape">
              <span className="size-1.5 rounded-full bg-tape animate-pulse" />
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            disabled={saving || loading}
            onClick={(e) => handleSaveSettings(e)}
            className={buttonClasses("primary", "gap-2 text-xs disabled:opacity-60")}
          >
            <Save className="size-4" /> {saving ? "Saving..." : "Save All Changes"}
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-chalk/10 pb-3">
        {[
          { key: "step4", label: "Step 4 · Round 2 (Online Eval)", icon: Video },
          { key: "step5", label: "Step 5 · Offline Round (GCETTB)", icon: MapPin },
          { key: "step6", label: "Step 6 · Final Leaderboard & Podium", icon: Trophy },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-sm px-3.5 py-2 font-display text-xs transition ${
                tab === item.key
                  ? "bg-evidence text-chalk"
                  : "border border-chalk/15 bg-board text-muted hover:text-chalk"
              }`}
            >
              <Icon className="size-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="py-10 text-sm text-muted">Loading configuration...</p>
      ) : tab === "step4" ? (
        <form onSubmit={(e) => handleSaveSettings(e)} className="space-y-5 rounded-sm border border-chalk/15 bg-board p-6">
          <h2 className="font-display text-lg text-chalk">Step 4 — Round 2 (Online Evaluation)</h2>

          <div>
            <label className="mb-1.5 block font-display text-xs uppercase text-tape">
              Selected Team Congratulations Text Box
            </label>
            <RichContentEditor
              value={settings.round2SelectedMessage}
              onChange={(val) => setSettings((prev) => ({ ...prev, round2SelectedMessage: val }))}
              placeholder="Write congratulations message or toggle Raw HTML..."
              minHeight={100}
              defaultPreview
              previewTitle="Live Round 2 Selected Preview"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-display text-xs uppercase text-tape">
              Online Evaluation Button Label
            </label>
            <input
              type="text"
              value={settings.round2EvalLinkLabel}
              onChange={(e) => setSettings({ ...settings, round2EvalLinkLabel: e.target.value })}
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-display text-xs uppercase text-tape">
                Software Track Evaluation Link (https://...)
              </label>
              <input
                type="url"
                placeholder="https://meet.google.com/software-eval"
                value={settings.round2SoftwareEvalLinkUrl}
                onChange={(e) =>
                  setSettings({ ...settings, round2SoftwareEvalLinkUrl: e.target.value })
                }
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-display text-xs uppercase text-tape">
                Hardware Track Evaluation Link (https://...)
              </label>
              <input
                type="url"
                placeholder="https://meet.google.com/hardware-eval"
                value={settings.round2HardwareEvalLinkUrl}
                onChange={(e) =>
                  setSettings({ ...settings, round2HardwareEvalLinkUrl: e.target.value })
                }
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-display text-xs uppercase text-tape">
                Demo Video Section Title
              </label>
              <input
                type="text"
                value={settings.round2DemoVideoTitle}
                onChange={(e) => setSettings({ ...settings, round2DemoVideoTitle: e.target.value })}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-display text-xs uppercase text-tape">
                YouTube Demo Video URL
              </label>
              <input
                type="url"
                placeholder="https://www.youtube.com/watch?v=..."
                value={settings.round2DemoVideoUrl}
                onChange={(e) => setSettings({ ...settings, round2DemoVideoUrl: e.target.value })}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
          </div>

          <div className="border-t border-chalk/10 pt-4">
            <label className="mb-1.5 block font-display text-xs uppercase text-evidence-glow">
              Step 4 Not-Selected ("Better Luck Next Time") Message
            </label>
            <RichContentEditor
              value={settings.round2NotSelectedMessage}
              onChange={(val) => setSettings((prev) => ({ ...prev, round2NotSelectedMessage: val }))}
              placeholder="Write not-selected announcement or toggle Raw HTML..."
              minHeight={90}
              defaultPreview={false}
            />
          </div>
        </form>
      ) : tab === "step5" ? (
        <div className="space-y-6">
          <form onSubmit={(e) => handleSaveSettings(e)} className="space-y-5 rounded-sm border border-chalk/15 bg-board p-6">
            <h2 className="font-display text-lg text-chalk">Step 5 — Offline Round (GCETTB Finale)</h2>

            <div>
              <label className="mb-1.5 block font-display text-xs uppercase text-tape">
                Offline Round Selection Message (Shown Below "Congratulations!")
              </label>
              <RichContentEditor
                value={settings.offlineSelectedMessage}
                onChange={(val) => setSettings((prev) => ({ ...prev, offlineSelectedMessage: val }))}
                placeholder="Write offline round selection message or toggle Raw HTML..."
                minHeight={100}
                defaultPreview={false}
              />
              <p className="mt-1 text-[11px] text-muted">
                Selected teams automatically see the confetti screen plus a "How to Reach College" button redirecting to /#how-to-reach.
              </p>
            </div>

            <div className="border-t border-chalk/10 pt-4">
              <label className="mb-1.5 block font-display text-xs uppercase text-evidence-glow">
                Step 5 Not-Selected ("Better Luck Next Time") Message
              </label>
              <RichContentEditor
                value={settings.offlineNotSelectedMessage}
                onChange={(val) => setSettings((prev) => ({ ...prev, offlineNotSelectedMessage: val }))}
                placeholder="Write offline not-selected message or toggle Raw HTML..."
                minHeight={90}
                defaultPreview={false}
              />
            </div>
          </form>

          {/* Promote Round 2 Teams to Offline Round (auto-emails teams) */}
          <div className="rounded-sm border border-chalk/15 bg-board p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base text-chalk">
                  Offline Round Shortlisting ({roundTeams.length} Round 2+ Teams)
                </h3>
                <p className="text-xs text-muted">
                  Advancing or marking teams below automatically emails all team members with your configured Step 5 message.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={advancing || selectedTeamIds.length === 0}
                  onClick={() => handleAdvanceOffline("OFFLINE_ROUND_SELECTED")}
                  className={buttonClasses("primary", "text-xs disabled:opacity-50")}
                >
                  Select for Offline Round ({selectedTeamIds.length})
                </button>
                <button
                  type="button"
                  disabled={advancing || selectedTeamIds.length === 0}
                  onClick={() => handleAdvanceOffline("OFFLINE_ROUND_NOT_SELECTED")}
                  className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
                >
                  Mark Not Selected
                </button>
              </div>
            </div>

            {roundTeams.length === 0 ? (
              <p className="mt-4 text-xs text-muted">
                No teams are currently in Round 2. Advance teams from Round 1 in "Judging & Rounds" first.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-chalk/15 font-display uppercase text-muted">
                      <th className="py-2 pr-3">Pick</th>
                      <th className="py-2 pr-3">Team</th>
                      <th className="py-2 pr-3">Track</th>
                      <th className="py-2">Current Stage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-chalk/10">
                    {roundTeams.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 pr-3">
                          <input
                            type="checkbox"
                            checked={selectedTeamIds.includes(t.id)}
                            onChange={() => toggleTeam(t.id)}
                          />
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-chalk">
                          {t.teamName} <span className="font-display text-muted">({t.teamCode})</span>
                        </td>
                        <td className="py-2.5 pr-3 text-muted">{t.track}</td>
                        <td className="py-2.5 font-display text-[11px] text-tape">{t.stageStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Publish Switch & Separate 1st / 2nd / 3rd Place Podium Messages */}
          <form onSubmit={(e) => handleSaveSettings(e)} className="space-y-5 rounded-sm border border-chalk/15 bg-board p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-chalk/10 pb-4">
              <div>
                <h2 className="font-display text-lg text-chalk">Step 6 — Final Results & Podium Messages</h2>
                <p className="text-xs text-muted">
                  Software teams only see the Software Top 20; Hardware teams only see the Hardware Top 20.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={notifyEmailsOnSave}
                    onChange={(e) => setNotifyEmailsOnSave(e.target.checked)}
                  />
                  Auto-email teams on publish
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-sm border border-tape/40 bg-ink px-4 py-2 text-xs">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.finalResultsPublished)}
                    onChange={(e) =>
                      setSettings({ ...settings, finalResultsPublished: e.target.checked })
                    }
                  />
                  <span className="font-display uppercase text-tape">
                    {settings.finalResultsPublished ? "Results LIVE" : "Results Hidden (Draft)"}
                  </span>
                </label>
              </div>
            </div>

            {/* 1st Place */}
            <div className="rounded-sm border border-tape/30 bg-ink/60 p-4 space-y-3">
              <p className="font-display text-xs uppercase tracking-wider text-tape">
                1st Place (Champion) Special Message
              </p>
              <input
                type="text"
                value={settings.finalRank1CongratsTitle}
                onChange={(e) => setSettings({ ...settings, finalRank1CongratsTitle: e.target.value })}
                placeholder="1st Place Headline"
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
              <RichContentEditor
                value={settings.finalRank1CongratsMessage}
                onChange={(val) => setSettings((prev) => ({ ...prev, finalRank1CongratsMessage: val }))}
                placeholder="1st place announcement..."
                minHeight={85}
                defaultPreview={false}
              />
            </div>

            {/* 2nd Place */}
            <div className="rounded-sm border border-chalk/20 bg-ink/60 p-4 space-y-3">
              <p className="font-display text-xs uppercase tracking-wider text-chalk">
                2nd Place (1st Runner-Up) Special Message
              </p>
              <input
                type="text"
                value={settings.finalRank2CongratsTitle}
                onChange={(e) => setSettings({ ...settings, finalRank2CongratsTitle: e.target.value })}
                placeholder="2nd Place Headline"
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
              <RichContentEditor
                value={settings.finalRank2CongratsMessage}
                onChange={(val) => setSettings((prev) => ({ ...prev, finalRank2CongratsMessage: val }))}
                placeholder="2nd place announcement..."
                minHeight={85}
                defaultPreview={false}
              />
            </div>

            {/* 3rd Place */}
            <div className="rounded-sm border border-evidence/30 bg-ink/60 p-4 space-y-3">
              <p className="font-display text-xs uppercase tracking-wider text-evidence-glow">
                3rd Place (2nd Runner-Up) Special Message
              </p>
              <input
                type="text"
                value={settings.finalRank3CongratsTitle}
                onChange={(e) => setSettings({ ...settings, finalRank3CongratsTitle: e.target.value })}
                placeholder="3rd Place Headline"
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
              <RichContentEditor
                value={settings.finalRank3CongratsMessage}
                onChange={(val) => setSettings((prev) => ({ ...prev, finalRank3CongratsMessage: val }))}
                placeholder="3rd place announcement..."
                minHeight={85}
                defaultPreview={false}
              />
            </div>

            {/* Step 6 Better Luck Next Time */}
            <div className="border-t border-chalk/10 pt-4">
              <label className="mb-1.5 block font-display text-xs uppercase text-evidence-glow">
                Step 6 Non-Podium / Better-Luck-Next-Time Message
              </label>
              <RichContentEditor
                value={settings.finalNotSelectedMessage}
                onChange={(val) => setSettings((prev) => ({ ...prev, finalNotSelectedMessage: val }))}
                placeholder="Final non-podium message..."
                minHeight={85}
                defaultPreview={false}
              />
            </div>

            {settings.finalResultsPublished && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => handleSaveSettings(e, { resendFinalEmails: true })}
                  className={buttonClasses("ghost", "gap-2 text-xs")}
                >
                  <Mail className="size-4" /> Resend Final Result Emails Now
                </button>
              </div>
            )}
          </form>

          {/* CSV Template Download & Track-Scoped Score Upload */}
          <div className="rounded-sm border border-chalk/15 bg-board p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base text-chalk">
                  Final Leaderboard CSV Import ({leaderboard.length} Total Ranked Teams)
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Download the pre-filled CSV template, enter <code className="text-tape">final_score</code> (leave <code className="text-tape">final_rank</code> blank to auto-rank per track), then upload it back.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className={buttonClasses("ghost", "gap-2 text-xs")}
                >
                  <Download className="size-4" /> Download CSV Template
                </button>
                <label className={buttonClasses("primary", "cursor-pointer gap-2 text-xs")}>
                  <Upload className="size-4" />
                  {importing ? "Uploading..." : "Upload Final Scores CSV"}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    disabled={importing}
                    onChange={handleCsvUpload}
                    className="hidden"
                  />
                </label>
                {leaderboard.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDeleteLbTarget({ mode: "all" })}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-evidence/50 bg-evidence/10 px-3 py-2 font-display text-xs text-evidence-glow transition hover:border-evidence hover:bg-evidence/20"
                  >
                    <Trash2 className="size-3.5" /> Clear Leaderboard
                  </button>
                )}
              </div>
            </div>

            {leaderboard.length > 0 && (
              <div className="mt-5">
                <div className="mb-3 flex gap-2">
                  {["SOFTWARE", "HARDWARE"].map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => setLbTrackTab(tr)}
                      className={`rounded-sm px-3 py-1.5 font-display text-xs ${
                        lbTrackTab === tr
                          ? "bg-tape/20 text-tape border border-tape/50"
                          : "border border-chalk/15 bg-ink text-muted"
                      }`}
                    >
                      {tr} Track ({leaderboard.filter((r) => r.track === tr).length})
                    </button>
                  ))}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-chalk/15 font-display uppercase text-muted">
                        <th className="py-2 pr-3">Rank</th>
                        <th className="py-2 pr-3">Team Code</th>
                        <th className="py-2 pr-3">Team Name</th>
                        <th className="py-2 pr-3 text-right">Final Score</th>
                        <th className="py-2 pr-3">Remarks</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-chalk/10">
                      {filteredLeaderboard.slice(0, 20).map((r) => (
                        <tr key={r.teamCode} className={r.finalRank <= 3 ? "bg-tape/10" : ""}>
                          <td className="py-2 pr-3 font-display text-tape">
                            #{r.finalRank}
                            {r.finalRank <= 3 && (
                              <CheckCircle2 className="ml-1 inline size-3.5 text-emerald-300" />
                            )}
                          </td>
                          <td className="py-2 pr-3 font-display text-muted">{r.teamCode}</td>
                          <td className="py-2 pr-3 font-medium text-chalk">{r.teamName}</td>
                          <td className="py-2 pr-3 text-right font-display text-chalk">{r.finalScore}</td>
                          <td className="py-2 pr-3 text-muted">{r.remarks || "—"}</td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              title="Delete entry from final leaderboard"
                              onClick={() => setDeleteLbTarget({ mode: "single", entry: r })}
                              className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 bg-evidence/10 px-2 py-1 text-[11px] text-evidence-glow transition hover:border-evidence hover:bg-evidence/20"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={Boolean(deleteLbTarget)}
        onClose={() => !deletingLb && setDeleteLbTarget(null)}
        title={deleteLbTarget?.mode === "all" ? "Clear Final Leaderboard" : "Delete Leaderboard Entry"}
      >
        {deleteLbTarget && (
          <div className="space-y-4 text-sm">
            {deleteLbTarget.mode === "all" ? (
              <p className="text-chalk/90">
                Permanently delete all <strong className="text-chalk">{leaderboard.length}</strong> ranked team entries from the final leaderboard table?
              </p>
            ) : (
              <p className="text-chalk/90">
                Permanently remove <strong className="text-chalk">{deleteLbTarget.entry.teamName}</strong>{" "}
                (<span className="font-mono text-xs text-tape">{deleteLbTarget.entry.teamCode}</span>) from the final leaderboard?
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingLb}
                onClick={() => setDeleteLbTarget(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingLb}
                onClick={confirmDeleteLeaderboard}
                className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
              >
                <Trash2 className="size-3.5" /> {deletingLb ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
