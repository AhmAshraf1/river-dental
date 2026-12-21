import LegalPage from "../../components/legal/LegalPage";
import { dentistTerms } from "../../../content/legal/dentistTerms";

export default function DentistTerms() {
  return <LegalPage doc={dentistTerms} intro="These terms apply to dentists, DSOs and other dental professionals who use River Dental Training." />;
}
