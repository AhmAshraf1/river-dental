import LegalPage from "../../components/legal/LegalPage";
import { privacyPolicy } from "../../../content/legal/privacyPolicy";

export default function PrivacyPolicy() {
  return <LegalPage doc={privacyPolicy} intro="How River Dental Training collects, uses, shares and protects your personal data." />;
}
