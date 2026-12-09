// pages/ProfilePage/ProfilePage.tsx — /profile 내 계정 · 통계 · 학습 설정 · 로그아웃 · 탈퇴
// 여러 기능을 엮음: profile(내 정보 · 통계 · 설정 저장 · 사진 · 탈퇴) · auth(로그아웃)
// 설정은 고르는 즉시 저장함 (저장 버튼 없음). 범위: 하루 목표 1~200장 · 간격 1~365일 (서버도 검사)
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loading } from "../../components/Loading";
import { Modal, ModalActions } from "../../components/Modal";
import { StreakHeatmap } from "../../components/StreakHeatmap";
import { signOut } from "../../features/auth/api";
import { useDeactivate } from "../../features/profile/hooks/useDeactivate";
import { useMe } from "../../features/profile/hooks/useMe";
import { useMyStats } from "../../features/profile/hooks/useMyStats";
import { useUpdateMe } from "../../features/profile/hooks/useUpdateMe";
import { useUploadAvatar } from "../../features/profile/hooks/useUploadAvatar";
import type { ProfilePatch } from "../../features/profile/api/profile";
import styles from "./ProfilePage.module.css";
import { env } from "../../config/env";
import { EXTENSION_VERSION } from "../../config/extension";
import { bugReportUrl } from "../../lib/bugReport"; // 12/10 버그 · 문의 폼 주소

type Cycle = "normal" | "loose" | "custom";
const CYCLES: { value: Cycle; label: string }[] = [
  { value: "normal", label: "보통" },
  { value: "loose", label: "여유롭게" },
  { value: "custom", label: "직접 입력" },
];
// 프리셋 간격(일): [모름, 헷갈림, 기억함] = [daysHard, daysMid, daysEasy]
const PRESET_DAYS: Record<Exclude<Cycle, "custom">, [number, number, number]> = { normal: [1, 3, 7], loose: [2, 5, 14] };
const ANSWERS = [
  { label: "모름", tone: "again" },
  { label: "헷갈림", tone: "hard" },
  { label: "기억함", tone: "good" },
] as const;
const GOALS = [10, 15, 20, 30];
const MAX_GOAL = 200;
const MAX_DAYS = 365;
const later = (d: number) => (d === 1 ? "내일" : `${d}일 뒤`);

export function ProfilePage() {
  const navigate = useNavigate();
  const me = useMe();
  const stats = useMyStats();
  const update = useUpdateMe(); // 이름 바꾸기 (가운데 로딩)
  const autoSave = useUpdateMe({ silent: true }); // 설정 자동 저장 (로딩 없이)
  const upload = useUploadAvatar();
  const deactivate = useDeactivate();

  const [goal, setGoal] = useState(15);
  const [goalCustom, setGoalCustom] = useState(false); // 하루 목표 "직접 입력" 칸을 보일지
  const [goalText, setGoalText] = useState("15"); // 입력 중엔 빈 칸도 허용해서 글자로 들고 있음
  const [cycle, setCycle] = useState<Cycle>("normal");
  const [custom, setCustom] = useState<[string, string, string]>(["1", "3", "7"]); // 직접 입력: 모름 · 헷갈림 · 기억함 → 며칠 뒤
  const [editingName, setEditingName] = useState<string | null>(null); // 이름 바꾸기 모달 (입력 중인 값)
  const [confirm, setConfirm] = useState<"logout" | "leave" | null>(null);
  const goalLabelId = useId();
  const cycleLabelId = useId();

  // 서버에서 받은 설정으로 처음 한 번만 채움 (이후엔 화면 값이 기준)
  const inited = useRef(false);
  useEffect(() => {
    const p = me.data;
    if (!p || inited.current) return;
    inited.current = true;
    setGoal(p.dailyLimit);
    setGoalCustom(!GOALS.includes(p.dailyLimit));
    setGoalText(String(p.dailyLimit));
    const days: [number, number, number] = [p.daysHard, p.daysMid, p.daysEasy];
    const match = (Object.keys(PRESET_DAYS) as Exclude<Cycle, "custom">[]).find((k) => PRESET_DAYS[k].every((d, i) => d === days[i]));
    setCycle(match ?? "custom");
    setCustom([String(p.daysHard), String(p.daysMid), String(p.daysEasy)]);
  }, [me.data]);

  if (me.isPending || stats.isPending) return <Loading label="프로필을 불러오는 중…" />;
  if (me.isError || stats.isError)
    return (
      <div className={styles.loggedOut} role="status">
        <span className={styles.outTitle}>프로필을 불러오지 못했어요</span>
        <span className={styles.outSub}>{(me.error ?? stats.error)?.message}</span>
      </div>
    );
  const p = me.data;
  const s = stats.data;

  const save = (patch: ProfilePatch) => autoSave.mutate(patch); // 실패하면 아래 에러 줄에 서버 문구

  // 복습 주기: 프리셋이면 그 간격을 바로 저장, 직접 입력이면 칸에서 벗어날 때 저장
  const chooseCycle = (c: Cycle) => {
    setCycle(c);
    if (c === "custom") return;
    const [h, m, e] = PRESET_DAYS[c];
    setCustom([String(h), String(m), String(e)]);
    save({ daysHard: h, daysMid: m, daysEasy: e });
  };
  const editCustom = (i: number, raw: string) =>
    setCustom((c) => c.map((v, j) => (j === i ? raw.replace(/\D/g, "").slice(0, 3) : v)) as [string, string, string]);
  // 칸을 벗어날 때 1~365일로 맞추고 저장 (비어 있으면 1일)
  const fixCustom = (i: number) => {
    const n = Math.min(MAX_DAYS, Math.max(1, parseInt(custom[i], 10) || 1));
    const next = custom.map((v, j) => (j === i ? String(n) : v)) as [string, string, string];
    setCustom(next);
    save({ daysHard: Number(next[0]), daysMid: Number(next[1]), daysEasy: Number(next[2]) });
  };

  const pickGoal = (v: string) => {
    if (v === "custom") {
      setGoalCustom(true);
      setGoalText(String(goal));
      return;
    }
    setGoalCustom(false);
    setGoal(Number(v));
    save({ dailyLimit: Number(v) });
  };
  // 칸을 벗어날 때 1~200장으로 맞추고 저장 (비어 있으면 지금 목표 유지)
  const fixGoal = () => {
    const n = Math.min(MAX_GOAL, Math.max(1, parseInt(goalText, 10) || goal));
    setGoal(n);
    setGoalText(String(n));
    save({ dailyLimit: n });
  };

  const intervals = cycle === "custom" ? null : PRESET_DAYS[cycle];

  return (
    <div className={styles.page}>
      {/* 계정: 사진(누르면 바꾸기) · 이름 · 이메일 */}
      <section className={`${styles.card} ${styles.account}`}>
        <label className={styles.avatar} title="프로필 사진 바꾸기" style={{ cursor: "pointer", overflow: "hidden" }}>
          {p.avatar ? <img src={p.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (p.name || p.email).charAt(0).toUpperCase()}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="프로필 사진 바꾸기"
            style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload.mutate(file);
            }}
          />
        </label>
        <div className={styles.accountText}>
          <h1 className={styles.name}>
            {p.name}{" "}
            <button type="button" className={styles.nameEdit} onClick={() => setEditingName(p.name)}>
              이름 바꾸기
            </button>
          </h1>
          <span className={styles.email}>
            {p.email} · {p.provider === "email" ? "이메일 계정" : `${p.provider} 계정`}으로 로그인
          </span>
          {upload.isPending && <span className={styles.email}>사진 올리는 중…</span>}
          {upload.isError && <span className={styles.errorText}>{upload.error.message}</span>}
        </div>
      </section>

      {/* 별 · 연속 학습 · 저장한 카드 */}
      <section className={styles.stats}>
        <div className={`${styles.stat} ${styles.statStars}`}>
          <span className={styles.statStarsLabel}>모은 별</span>
          <span className={styles.starsRow}>
            <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2 6.4 20.2l1.1-6.3L2.9 9.5l6.3-.9z" />
            </svg>
            <span className={styles.starsNum}>{s.stars}</span>
          </span>
          <span className={styles.starsHint}>복습에서 ‘기억함’을 고를 때마다 1개씩 모여요</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>연속 학습</span>
          <span className={styles.statValue}>
            {s.streakDays}
            <span className={styles.statUnit}>일</span>
          </span>
          <span className={styles.statSub}>최고 기록 {s.bestStreakDays}일</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>저장한 카드</span>
          <span className={styles.statValue}>
            {s.savedCards}
            <span className={styles.statUnit}>장</span>
          </span>
          <span className={styles.statSub}>
            내가 만든 덱 {s.myDeckCount}개 · 저장한 덱 {s.savedDeckCount}개
          </span>
        </div>
      </section>

      <StreakHeatmap heatmap={s.heatmap} />

      {/* 학습 설정 (고르면 바로 저장) */}
      <section className={styles.group}>
        <h2 className={styles.groupTitle}>학습 설정</h2>
        <div className={styles.list}>
          <div className={styles.row}>
            <span className={styles.rowText}>
              <span id={goalLabelId} className={styles.rowTitle}>하루 복습 목표</span>
              <span className={styles.rowSub}>
                {goalCustom ? `1~${MAX_GOAL}장 사이로 직접 정해요 · 넘치는 날엔 오래 기다린 카드부터 채워요` : "넘치는 날엔 오래 기다린 카드부터 채우고, 나머지는 내일로 넘겨요"}
              </span>
            </span>
            <span className={styles.goalControls}>
              {goalCustom && (
                <span className={styles.customRow}>
                  <input
                    className={styles.dayInput}
                    type="text"
                    inputMode="numeric"
                    value={goalText}
                    aria-label="하루에 복습할 카드 수"
                    onChange={(e) => setGoalText(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    onBlur={fixGoal}
                  />
                  <span className={styles.daySuffix}>장</span>
                </span>
              )}
              <select className={styles.select} aria-labelledby={goalLabelId} value={goalCustom ? "custom" : goal} onChange={(e) => pickGoal(e.target.value)}>
                {GOALS.map((g) => (
                  <option key={g} value={g}>
                    {g}장
                  </option>
                ))}
                <option value="custom">직접 입력</option>
              </select>
            </span>
          </div>

          <div className={`${styles.row} ${styles.rowCol}`}>
            <div className={styles.rowTop}>
              <span className={styles.rowText}>
                <span id={cycleLabelId} className={styles.rowTitle}>복습 주기</span>
                <span className={styles.rowSub}>복습에서 고른 답에 따라 다음에 다시 나오는 날이에요</span>
              </span>
              <div role="radiogroup" aria-labelledby={cycleLabelId} className={styles.segment}>
                {CYCLES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={cycle === c.value}
                    className={cycle === c.value ? `${styles.seg} ${styles.segOn}` : styles.seg}
                    onClick={() => chooseCycle(c.value)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.intervals}>
              {ANSWERS.map((a, i) => (
                <div key={a.label} className={`${styles.interval} ${styles[a.tone]}`}>
                  <span className={styles.intervalAnswer}>{a.label}</span>
                  {intervals ? (
                    <span className={styles.intervalNext}>{later(intervals[i])}</span>
                  ) : (
                    <span className={styles.customRow}>
                      <input
                        className={styles.dayInput}
                        type="text"
                        inputMode="numeric"
                        value={custom[i]}
                        aria-label={`${a.label}를 고르면 며칠 뒤에 다시 나올지`}
                        onChange={(e) => editCustom(i, e.target.value)}
                        onBlur={() => fixCustom(i)}
                      />
                      <span className={styles.daySuffix}>일 뒤</span>
                    </span>
                  )}
                </div>
              ))}
            </div>
            <span className={styles.intervalNote}>{cycle === "custom" ? `1~${MAX_DAYS}일 사이로 직접 정해요` : "‘기억함’을 계속 고르면 간격이 조금씩 더 길어져요"}</span>
          </div>
        </div>
        {autoSave.isError && <p className={styles.errorText}>설정을 저장하지 못했어요 · {autoSave.error.message}</p>}
      </section>

      {/* 익스텐션 (12/7): 이미 설치한 사람이 업데이트 · 다시 받으러 오는 자리 → 계정 바로 위, 아래쪽에 */}
      <section className={styles.group}>
        <h2 className={styles.groupTitle}>익스텐션</h2>
        <div className={styles.list}>
          <Link to="/extension" className={styles.accountBtn}>
            <span aria-hidden="true" className={styles.accountIcon}>⬇</span>
            {/* ← 12/10 이전: 설치 · 업데이트 안내 */}
            <span className={styles.accountBtnText}>익스텐션 설치 · 사용법</span>
            <span className={styles.dangerHint}>{env.extensionStoreUrl ? "크롬 웹스토어" : `수업용 버전 ${EXTENSION_VERSION}`}</span>
          </Link>
          <Link to="/privacy" className={styles.accountBtn}>
            <span aria-hidden="true" className={styles.accountIcon}>§</span>
            <span className={styles.accountBtnText}>개인정보처리방침</span>
          </Link>
        </div>
      </section>

      {/* 12/10 문의: 버그 · 불편한 점 신고 (Tally 폼, 새 탭) → 익스텐션 칸 바로 아래 */}
      <section className={styles.group}>
        <h2 className={styles.groupTitle}>문의</h2>
        <div className={styles.list}>
          <a href={bugReportUrl("/profile")} target="_blank" rel="noreferrer" className={styles.accountBtn}>
            <span aria-hidden="true" className={styles.accountIcon}>🐞</span>
            <span className={styles.accountBtnText}>버그 · 문의 보내기</span>
            <span className={styles.dangerHint}>새 창 ↗</span>
          </a>
        </div>
      </section>

      {/* 계정 */}
      <section className={styles.group}>
        <h2 className={styles.groupTitle}>계정</h2>
        <div className={styles.list}>
          {p.userType === "admin" && (
            <Link to="/admin" className={styles.accountBtn}>
              <span aria-hidden="true" className={styles.accountIcon}>⚙</span>
              <span className={styles.accountBtnText}>관리자 페이지</span>
            </Link>
          )}
          <button type="button" className={styles.accountBtn} onClick={() => setConfirm("logout")}>
            <span aria-hidden="true" className={styles.accountIcon}>⇥</span>
            <span className={styles.accountBtnText}>로그아웃</span>
          </button>
          <button type="button" className={`${styles.accountBtn} ${styles.danger}`} onClick={() => setConfirm("leave")}>
            <span className={styles.accountBtnText}>회원 탈퇴</span>
            <span className={styles.dangerHint}>계정을 닫아요 · 카드와 덱은 지워지지 않지만 다시 쓸 수 없어요</span>
          </button>
        </div>
      </section>

      {editingName !== null && (
        <Modal title="이름 바꾸기" onClose={() => setEditingName(null)}>
          <div className={styles.modalBody}>
            <input
              className={styles.nameInput}
              value={editingName}
              maxLength={80}
              autoFocus
              aria-label="이름"
              onChange={(e) => setEditingName(e.target.value)}
            />
            <ModalActions
              confirmLabel="저장"
              busy={update.isPending}
              onCancel={() => setEditingName(null)}
              onConfirm={() => {
                const name = editingName.trim();
                if (!name) return;
                update.mutate({ name }, { onSuccess: () => setEditingName(null) });
              }}
            />
          </div>
        </Modal>
      )}

      {confirm === "logout" && (
        <Modal title="로그아웃할까요?" onClose={() => setConfirm(null)}>
          <div>
            <p className={styles.confirmBody}>다시 로그인하면 카드와 별은 그대로 있어요.</p>
            <ModalActions
              confirmLabel="로그아웃"
              onCancel={() => setConfirm(null)}
              onConfirm={() => {
                setConfirm(null);
                void signOut().then(() => navigate("/", { replace: true })); // AuthProvider가 캐시를 비움
              }}
            />
          </div>
        </Modal>
      )}

      {confirm === "leave" && (
        <Modal title="정말 탈퇴할까요?" onClose={() => setConfirm(null)}>
          <div>
            <p className={styles.confirmBody}>계정과 저장한 카드 · 덱 · 복습 기록이 모두 바로 삭제되고, 되돌릴 수 없어요. 다른 사람이 저장해 간 카드는 그 사람에게 남아요. 같은 이메일로 다시 가입하면 새 계정으로 시작해요. 마지막 관리자는 탈퇴할 수 없어요.</p>
            {/* ← 12/9 이전: 계정이 비활성화되고 로그아웃돼요. 같은 이메일로 로그인해도 카드 · 덱을 쓸 수 없어요 (서버가 막음). */}
            {deactivate.isError && <p className={styles.errorText}>{deactivate.error.message}</p>}
            <ModalActions
              confirmLabel="탈퇴하기"
              tone="danger"
              busy={deactivate.isPending}
              onCancel={() => setConfirm(null)}
              onConfirm={() => deactivate.mutate(undefined, { onSuccess: () => navigate("/", { replace: true }) })} // 성공하면 로그아웃까지 됨
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
