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
        <div className="profile-emergency-copy">
          <strong>Emergency contact</strong>
          <span>Malaybalay City CDRRMO</span>
        </div>
        <div className="profile-emergency-actions">
          <a
            className="profile-emergency-call"
            href={phoneHref}
            aria-label={`Call Malaybalay City CDRRMO at ${cityResponse.number}`}
          >
            {cityResponse.number}
          </a>
          <a
            className="profile-emergency-directory"
            href={`${MAIN_BETTERMC_URL}/disaster-monitoring#emergency-contacts`}
          >
            All emergency contacts
          </a>
          <a className="profile-emergency-source" href={cityResponse.sourceUrl} target="_blank" rel="noreferrer">
            Source checked {cityResponse.verifiedOn}
          </a>
        </div>
      </div>
    </aside>
  );
}
