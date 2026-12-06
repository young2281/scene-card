// pages/AdminPage/AdminPage.tsx — /admin 사용자 목록 표 + 줄마다 "관리자로 / 일반으로" 버튼 (RequireAdmin 안쪽)
// 서버가 만든 두 가지만: 목록 보기(GET /api/profiles/all) · 권한 바꾸기(PUT /api/profiles/:id/type)
import { Link } from "react-router";
import { Loading } from "../../components/Loading";
import { useAllUsers } from "../../features/profile/hooks/useAllUsers";
import { useChangeUserType } from "../../features/profile/hooks/useChangeUserType";
import { useMe } from "../../features/profile/hooks/useMe";
import styles from "./AdminPage.module.css";

export function AdminPage() {
  const { data: me } = useMe();
  const users = useAllUsers();
  const change = useChangeUserType();

  if (users.isPending) return <Loading label="사용자를 불러오는 중…" />;

  return (
    <div className={styles.page}>
      <Link to="/profile" className={styles.back}>
        ‹ 프로필
      </Link>
      <h1 className={styles.title}>관리자 · 사용자 {users.data?.length ?? 0}명</h1>
      {users.isError && (
        <p className={styles.error}>
          {users.error.message}{" "}
          <button type="button" onClick={() => users.refetch()}>
            다시 불러오기
          </button>
        </p>
      )}
      {change.isError && <p className={styles.error}>{change.error.message}</p>}

      {users.data && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>이름</th>
                <th>이메일</th>
                <th>권한</th>
                <th>가입일</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => {
                const next = u.userType === "admin" ? "user" : "admin"; // 누르면 바뀔 권한
                const isMe = u.id === me?.id;
                return (
                  <tr key={u.id}>
                    <td>
                      {u.name}
                      {isMe && <span className={styles.me}>나</span>}
                    </td>
                    <td className={styles.dim}>{u.email}</td>
                    <td>
                      <span className={u.userType === "admin" ? `${styles.badge} ${styles.admin}` : styles.badge}>
                        {u.userType === "admin" ? "관리자" : "일반"}
                      </span>
                    </td>
                    <td className={styles.dim}>{u.createdAt.slice(0, 10)}</td>
                    <td>
                      <button
                        type="button"
                        className={styles.btn}
                        disabled={change.isPending || isMe} // 내 권한은 못 바꿈 (실수로 관리자를 잃지 않게)
                        title={isMe ? "내 권한은 바꿀 수 없어요" : undefined}
                        onClick={() => change.mutate({ userId: u.id, userType: next })}
                      >
                        {next === "admin" ? "관리자로" : "일반으로"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
// 🤔 지금: 사용자 정지 · 공유 덱 내리기 같은 기능 없음 (서버에도 없음) / 할 일(제출 후): 보류 표 참고
