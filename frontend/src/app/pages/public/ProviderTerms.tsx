import LegalPage from "../../components/legal/LegalPage";
import { providerTerms } from "../../../content/legal/providerTerms";

export default function ProviderTerms() {
  return <LegalPage doc={providerTerms} intro="These terms apply to clinics, training centres and individuals who deliver training through River Dental Training." />;
}
