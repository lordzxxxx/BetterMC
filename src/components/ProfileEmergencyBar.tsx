import { ArrowUpRight, Phone, ShieldAlert } from "lucide-react";
import { emergencyContacts, emergencyTelephoneHref } from "../emergencyContacts";
import { MAIN_BETTERMC_URL } from "../governmentOffices";

const cityResponse = emergencyContacts.find((contact) => contact.id === "cdrrmo");

export function ProfileEmergencyBar() {
  if (!cityResponse) return null;

  const phoneHref = emergencyTelephoneHref(cityResponse.number);
  if (!phoneHref || !cityResponse.number) return null;

  return (
    <aside className="profile-emergency-bar" aria-label="Verified city emergency contact">
      <div className="profile-emergency-bar-inner container">
        <span className="profile-emergency-mark" aria-hidden="true">
          <ShieldAlert />
        </span>
        <div className="profile-emergency-copy">
          <strong>Emergency support</strong>
          <span>Malaybalay City CDRRMO · {cityResponse.number}</span>
        </div>
        <div className="profile-emergency-actions">
          <a className="profile-emergency-call" href={phoneHref}>
            <Phone aria-hidden="true" />
            <span>Call CDRRMO</span>
          </a>
          <a
            className="profile-emergency-directory"
            href={`${MAIN_BETTERMC_URL}/disaster-monitoring#emergency-contacts`}
          >
            <span>All emergency contacts</span>
            <ArrowUpRight aria-hidden="true" />
          </a>
          <a className="profile-emergency-source" href={cityResponse.sourceUrl} target="_blank" rel="noreferrer">
            Source · checked {cityResponse.verifiedOn}
          </a>
        </div>
      </div>
    </aside>
  );
}
