import { PageHeader } from "@/components/page-header";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const settingLabels: Record<string, string> = {
  companyName: "Company name",
  defaultBagWeightKg: "Default bag weight (kg)",
  defaultLanguage: "Default language",
  planningMeetingDay: "Planning meeting day",
};

function humanizeSettingKey(key: string) {
  if (settingLabels[key]) return settingLabels[key];

  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();

  return words ? words.charAt(0).toUpperCase() + words.slice(1).toLowerCase() : key;
}

function settingGroup(key: string) {
  if (/company|organisation|organization/i.test(key)) return "Organization";
  if (/language|locale|timezone|currency/i.test(key)) return "Localization";
  if (/planning|weight|quantity|production|inventory/i.test(key)) return "Operations defaults";
  return "Other settings";
}

export default async function SettingsPage() {
  const settings = await prisma.appSetting.findMany({ orderBy: { key: "asc" } });
  const groups = ["Organization", "Operations defaults", "Localization", "Other settings"]
    .map((name) => ({ name, settings: settings.filter((setting) => settingGroup(setting.key) === name) }))
    .filter((group) => group.settings.length > 0);

  return (
    <>
      <PageHeader
        title="System Settings"
        description="Read-only operational configuration. Environment secrets and device keys remain outside the database."
      />

      {groups.length ? (
        <div className="space-y-5">
          {groups.map((group) => (
            <section className="card overflow-hidden" key={group.name} aria-labelledby={`settings-${group.name.replaceAll(" ", "-").toLowerCase()}`}>
              <div className="border-b border-slate-200 p-5">
                <h2
                  className="font-bold"
                  id={`settings-${group.name.replaceAll(" ", "-").toLowerCase()}`}
                >
                  {group.name}
                </h2>
              </div>
              <div className="table-wrap">
                <table className="erp-table">
                  <caption className="sr-only">{group.name} configuration</caption>
                  <thead>
                    <tr>
                      <th>Setting</th>
                      <th>Value</th>
                      <th>Last updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.settings.map((setting) => (
                      <tr key={setting.id}>
                        <td>
                          <b>{humanizeSettingKey(setting.key)}</b>
                          <div className="mt-1 font-mono text-xs text-slate-500">{setting.key}</div>
                        </td>
                        <td>{setting.value}</td>
                        <td>{setting.updatedAt.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="card p-10 text-center" aria-labelledby="settings-empty-title">
          <h2 className="font-bold" id="settings-empty-title">No application settings</h2>
          <p className="mt-2 text-sm text-slate-500">
            Operational defaults will appear here after they are configured.
          </p>
        </section>
      )}
    </>
  );
}
