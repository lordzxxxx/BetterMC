# Project NOAH emergency directory

The directory is maintained in `src/emergencyContacts.json`. Authorized repository editors can update contact data through a reviewed GitHub data-only change; application code does not need to change. Vercel publishes the update after the normal checks and deployment. This is not a live dispatch or call management system.

For each entry, verify the number directly against the official issuing agency before changing it. Record the actual check date in `verifiedOn`, keep the direct `sourceUrl`, and use `null` when a number cannot be confirmed. Use a unique `id` and `priority` for ordering. The build validates number shape, source URL, and date. Do not add an emergency `tel:` link for an unverified number. Do not characterize a general office number as a dedicated 24/7 line without an official source saying so.

The city contact directory is at https://sakata.malaybalaycity.gov.ph/contact-us/. The city Citizen's Charter describes the local CDRRMO receiving and dispatching calls. Calling national 911 from a device follows the telecom network's routing; BetterMC neither controls that route nor logs a call. Any SIP/PBX integration or automated dispatch requires written authorization, a telecom or government connection, privacy and retention rules, and operational testing with the responsible agencies. No such integration is configured here.
