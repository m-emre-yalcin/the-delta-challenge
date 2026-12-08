# Data pack: The Delta build challenge

Everything in this pack is synthetic. The people, profiles and messages were generated for this exercise and do not describe real people. Some company names are real; the people working there are not.

## The group

Four people have agreed to pool their networks. Each of them downloaded their LinkedIn data ("Get a copy of your data") and shared it with you.

| Folder | Who | Role |
|---|---|---|
| `lerato_mokoena_linkedin_export/` | Lerato Mokoena | Founder & CEO of a B2B SaaS startup, Berlin |
| `jonas_weber_linkedin_export/` | Jonas Weber | Principal at an early-stage VC, Berlin |
| `priya_nair_linkedin_export/` | Priya Nair | Head of Talent at a scaleup, Berlin |
| `tom_okafor_linkedin_export/` | Tom Okafor | Operator and angel, ex-COO, Hamburg |

## Files per person

These follow the format of a real LinkedIn export.

- `Connections.csv`: first-degree connections. **Note:** like the real export, the file starts with a few lines of notes before the header row. Columns are `First Name, Last Name, URL, Email Address, Company, Position, Connected On`. Company and position are a snapshot taken when the person last updated their profile, so they can be out of date. Most emails are empty.
- `Profile.csv`: the owner's own profile.
- `Positions.csv`: the owner's own work history.
- `messages.csv`: the owner's LinkedIn messages (sender, recipient, date, content).

Tom also exported his Google Contacts: `tom_okafor_linkedin_export/google_contacts.csv`. Some of these people are on LinkedIn, some are not.

## Enrichment

`enrichment/public_profiles.jsonl` stands in for a profile enrichment API (the kind of service a real product would call to get more than the export gives you). One JSON object per line, keyed by `profile_url`, with headline, location, about, experience, education and skills.

It does not cover everyone. Where it disagrees with `Connections.csv`, it is usually the newer of the two (see `fetched_at`).

## Things you will run into

The data is messy on purpose, the way real exports are. For example: the same person in several people's networks, URLs with and without a trailing slash, odd capitalisation and emojis in names, deleted accounts, duplicate rows, out-of-date job titles and missing fields. How you deal with this is part of the exercise.
