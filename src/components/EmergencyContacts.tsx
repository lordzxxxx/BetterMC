import { ExternalLink, Phone, ShieldAlert } from "lucide-react";
import { emergencyContacts, emergencyTelephoneHref, type EmergencyContact } from "../emergencyContacts";

function ContactCard({ contact }: { contact: EmergencyContact }) {
  const href = emergencyTelephoneHref(contact.number);
  return (
    <article className="dm-contact-card">
      <div className="dm-contact-copy">
        <span className="dm-contact-category">{contact.category}</span>
        <h3>{contact.name}</h3>
        <p className="dm-contact-department">{contact.department}</p>
        <p>{contact.services}</p>
      </div>
      <div className="dm-contact-action">
        <strong>{contact.number ?? "Number unavailable"}</strong>
        {href ? (
          <a href={href} aria-label={`Call ${contact.name} at ${contact.number}`}>
            <Phone aria-hidden="true" /> Call now
          </a>
        ) : (
          <span className="dm-contact-no-call">Contact city CDRRMO for assistance</span>
        )}
      </div>
      <a className="dm-contact-source" href={contact.sourceUrl} target="_blank" rel="noreferrer">
        Source: {contact.sourceLabel} · checked {contact.verifiedOn} <ExternalLink aria-hidden="true" />
      </a>
    </article>
  );
}

export default function EmergencyContacts() {
  const priority = emergencyContacts.filter((contact) => contact.priority <= 2);
  const responders = emergencyContacts.filter((contact) => contact.priority > 2);
  return (
    <section className="section container dm-emergency-section" id="emergency-contacts" aria-labelledby="dm-emergency-title">
      <div className="dm-section-heading">
        <div>
          <span className="eyebrow"><ShieldAlert aria-hidden="true" /> Emergency assistance</span>
          <h2 id="dm-emergency-title">Call for help</h2>
          <p className="dm-section-desc">For immediate danger, call 911 or the Malaybalay CDRRMO. Tell the dispatcher your barangay, exact location, the incident and the number of people needing help.</p>
        </div>
      </div>
      <div className="dm-priority-contacts" aria-label="Priority emergency hotlines">
        {priority.map((contact) => <ContactCard key={contact.id} contact={contact} />)}
      </div>
      <div className="dm-responders-heading">
        <h3>Local responders and services</h3>
        <p>Tap a number to open your phone app. On a desktop without calling support, use the displayed number on a phone.</p>
      </div>
      <div className="dm-responders-grid">
        {responders.map((contact) => <ContactCard key={contact.id} contact={contact} />)}
      </div>
      <p className="dm-emergency-caveat">911 is the national emergency hotline. BetterMC does not route, connect or log calls, and cannot confirm which center will answer. Barangay response team numbers are shown only when an official source is available.</p>
    </section>
  );
}
