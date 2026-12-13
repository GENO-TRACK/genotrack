import { useEffect, useState } from "react";
import DashboardLayout from "../../components/dashboard/DashboardLayout";
import { useLanguage } from "../../i18n/useLanguage";
import "./AdminDashboard.css";
import "./AccessRequestsPage.css";

const ROLES = [
  "admin",
  "hospital_staff",
  "lab_technician",
  "police_investigator",
];
const HOSPITAL_ROLES = ["staff", "geneticist", "hospital_admin"];

export default function AccessRequestsPage({ loadRequests, assignRole }) {
  const { t, lang } = useLanguage();
  const [requests, setRequests] = useState([]);
  const [selections, setSelections] = useState({});
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    loadRequests()
      .then((result) => {
        if (active) setRequests(result);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError?.message || t("access.loadError"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadRequests, t]);

  function updateSelection(userId, key, value) {
    setSelections((current) => ({
      ...current,
      [userId]: {
        role: "",
        hospitalRole: "staff",
        ...current[userId],
        [key]: value,
      },
    }));
    setError("");
    setNotice("");
  }

  async function handleAssign(request) {
    const selection = selections[request.id];
    if (!selection?.role) {
      setError(t("access.chooseRole"));
      return;
    }

    setAssigningId(request.id);
    setError("");
    setNotice("");

    try {
      await assignRole({
        userId: request.id,
        role: selection.role,
        hospitalRole:
          selection.role === "hospital_staff"
            ? selection.hospitalRole
            : undefined,
      });
      setRequests((current) =>
        current.filter((item) => item.id !== request.id),
      );
      setNotice(t("access.assigned"));
    } catch (assignError) {
      setError(assignError?.message || t("access.assignError"));
    } finally {
      setAssigningId("");
    }
  }

  return (
    <DashboardLayout role="admin">
      <main className="access-requests-page">
        <header className="ad-head">
          <div>
            <span className="ad-tag">{t("nav.accessRequests")}</span>
            <h1>{t("access.title")}</h1>
            <p>{t("access.subtitle")}</p>
          </div>
        </header>

        {error && (
          <p className="access-message error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="access-message success" role="status">
            {notice}
          </p>
        )}

        {loading ? (
          <p className="access-empty">{t("access.loading")}</p>
        ) : requests.length === 0 ? (
          <p className="access-empty">{t("access.empty")}</p>
        ) : (
          <section className="access-request-list" aria-label={t("access.title")}>
            {requests.map((request) => {
              const selection = selections[request.id] || {};
              const isAssigning = assigningId === request.id;

              return (
                <article className="ad-card access-request" key={request.id}>
                  <div className="access-request-details">
                    <h2>{request.fullName}</h2>
                    <p dir="ltr">{request.email}</p>
                    <p dir="ltr">{request.phoneNumber}</p>
                    <span
                      className={`access-verification ${
                        request.isEmailVerified ? "verified" : "unverified"
                      }`}
                    >
                      {request.isEmailVerified
                        ? t("access.emailVerified")
                        : t("access.emailUnverified")}
                    </span>
                    <time dateTime={request.createdAt}>
                      {new Date(request.createdAt).toLocaleString(
                        lang === "ar" ? "ar-EG" : "en-GB",
                      )}
                    </time>
                  </div>

                  <div className="access-request-controls">
                    <label>
                      <span>{t("access.chooseRole")}</span>
                      <select
                        value={selection.role || ""}
                        onChange={(event) =>
                          updateSelection(request.id, "role", event.target.value)
                        }
                        disabled={isAssigning}
                      >
                        <option value="">{t("access.chooseRole")}</option>
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {t(`access.role.${role}`)}
                          </option>
                        ))}
                      </select>
                    </label>

                    {selection.role === "hospital_staff" && (
                      <label>
                        <span>{t("access.chooseHospitalRole")}</span>
                        <select
                          value={selection.hospitalRole || "staff"}
                          onChange={(event) =>
                            updateSelection(
                              request.id,
                              "hospitalRole",
                              event.target.value,
                            )
                          }
                          disabled={isAssigning}
                        >
                          {HOSPITAL_ROLES.map((role) => (
                            <option key={role} value={role}>
                              {t(`access.hospitalRole.${role}`)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <button
                      type="button"
                      className="sm-add"
                      onClick={() => handleAssign(request)}
                      disabled={isAssigning || !selection.role}
                    >
                      {isAssigning ? t("access.assigning") : t("access.assign")}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </DashboardLayout>
  );
}
