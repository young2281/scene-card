// pages/WelcomePage/WelcomePage.tsx — 처음 들어온 사람이 이름 · 사진 · 복습 설정을 확인하는 페이지
// 모든 칸에 값이 채워져 있어서 확인만 누르면 됨. 바꾸고 싶은 값만 고침 (이름은 빈 칸만 안 됨)
// 흐름: onboarded 전이면 RequireAuth가 /welcome으로 보냄 → 확인 → 프로필 저장 + onboarded 저장 → 홈(/)
// 나중에 바꾸고 싶으면 프로필 페이지에서 같은 useUpdateMe로 고침
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { markOnboarded } from "../../features/auth/api";
import { useMe } from "../../features/profile/hooks/useMe";
import { useUpdateMe } from "../../features/profile/hooks/useUpdateMe";
import { useUploadAvatar } from "../../features/profile/hooks/useUploadAvatar";
import { Loading } from "../../components/Loading";
import { AuthCard } from "../../components/AuthCard";
import styles from "./WelcomePage.module.css";

export function WelcomePage() {
  const navigate = useNavigate();
  const { data: me, isPending } = useMe();
  const update = useUpdateMe();
  const upload = useUploadAvatar();
  const [onboardError, setOnboardError] = useState(""); // onboarded 저장이 실패했을 때 문구

  if (isPending || !me) return <Loading />;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget); // 제출 때 한 번에 읽음
    setOnboardError("");
    update.mutate(
      {
        name: String(f.get("name")).trim(),
        dailyLimit: Number(f.get("dailyLimit")),
        daysEasy: Number(f.get("daysEasy")),
        daysMid: Number(f.get("daysMid")),
        daysHard: Number(f.get("daysHard")),
      },
      // 프로필이 저장되면 onboarded 저장 → 홈으로
      {
        onSuccess: () =>
          markOnboarded()
            .then(() => navigate("/", { replace: true }))
            .catch((err: Error) => setOnboardError(err.message)),
      },
    );
  }

  return (
    <AuthCard title="처음 설정" wide>
      <form className={styles.form} onSubmit={onSubmit}>
        <p className={styles.lead}>기본값이 채워져 있어요. 바꾸고 싶은 것만 고치고 확인을 눌러 주세요.</p>

        {/* 사진 + 이름 한 줄 */}
        <div className={styles.who}>
          <label className={styles.avatarPick} aria-label="프로필 사진 고르기">
            {me.avatar ? (
              <img className={styles.avatar} src={me.avatar} alt="내 사진" />
            ) : (
              <span className={styles.avatar}>{(me.name || "·").charAt(0).toUpperCase()}</span>
            )}
            <span className={styles.avatarHint}>{upload.isPending ? "올리는 중…" : "사진 바꾸기"}</span>
            <input
              className={styles.file}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file); // 고르면 바로 올림 (확인 버튼과 따로)
              }}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>이름</span>
            <input
              className={styles.input}
              name="name"
              required
              maxLength={80}
              defaultValue={me.name} // 이메일 가입은 "사용자", 소셜 로그인은 구글 이름. 그대로 둬도 됨
            />
          </label>
        </div>
        {upload.isError && <p className={styles.error}>{upload.error.message}</p>}

        {/* 복습 설정 4칸 */}
        <fieldset className={styles.group}>
          <legend className={styles.legend}>복습 설정</legend>
          <label className={styles.field}>
            <span className={styles.label}>하루 복습 카드 수</span>
            <input className={styles.input} name="dailyLimit" type="number" min={1} max={200} defaultValue={me.dailyLimit} />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>기억함 → 며칠 뒤</span>
            <input className={styles.input} name="daysEasy" type="number" min={1} max={365} defaultValue={me.daysEasy} />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>헷갈림 → 며칠 뒤</span>
            <input className={styles.input} name="daysMid" type="number" min={1} max={365} defaultValue={me.daysMid} />
          </label>
          <label className={styles.field}>
            <span className={styles.label}>모름 → 며칠 뒤</span>
            <input className={styles.input} name="daysHard" type="number" min={1} max={365} defaultValue={me.daysHard} />
          </label>
        </fieldset>

        {update.isError && <p className={styles.error}>{update.error.message}</p>}
        {onboardError && <p className={styles.error}>{onboardError}</p>}
        <button className={styles.submit} disabled={update.isPending}>{update.isPending ? "저장하는 중…" : "확인"}</button>
      </form>
    </AuthCard>
  );
}
