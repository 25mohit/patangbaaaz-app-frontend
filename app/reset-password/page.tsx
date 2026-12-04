import { RecoveryPage } from "../../components/RecoveryPage";
import type { AuthPageProps } from "../../components/AuthPage";

export const metadata = { referrer: "no-referrer", robots: { index: false } };

export default function Page(props: AuthPageProps) {
  return <RecoveryPage {...props} reset />;
}
