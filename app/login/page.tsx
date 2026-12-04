import { AuthPage, type AuthPageProps } from "../../components/AuthPage";
export default function Page(props: AuthPageProps) {
  return <AuthPage {...props} signup={false} />;
}
