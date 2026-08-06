import { PageHeader } from "@/components/page-header";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await prisma.appSetting.findMany({ orderBy: { key: "asc" } });
  return <>
    <PageHeader title="System Settings" description="Read-only operational configuration. Environment secrets and device keys remain outside the database."/>
    <section className="card overflow-hidden"><div className="table-wrap"><table className="erp-table"><thead><tr><th>Setting</th><th>Value</th><th>Last updated</th></tr></thead><tbody>
      {settings.map((setting) => <tr key={setting.id}><td><b>{setting.key}</b></td><td>{setting.value}</td><td>{setting.updatedAt.toLocaleString()}</td></tr>)}
    </tbody></table></div></section>
  </>;
}
