import { RecoveryPage } from "../../components/RecoveryPage";
import type { AuthPageProps } from "../../components/AuthPage";

export default function Page(props: AuthPageProps) {
  return <RecoveryPage {...props} reset={false} />;
}
