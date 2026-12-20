# College sport directory inputs

- NCAA Research, [2025–26 projected sport sponsorship by school](https://ncaaorg.s3.amazonaws.com/research/sportpart/RES_ProjectedSportsSponsorshipbySchool.xlsx): published school names, primary division, and sponsored sport flags.
- NCES, [IPEDS HD2024](https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip): institution identifiers, campus city and state, and public campus website. The generated file does not contain street addresses, personal contact data, records about athletes, or revenue information.

Generate the lookup with `python scripts/build-college-team-directory.py sponsorship.xlsx HD2024.zip` (requires openpyxl). Only unique institution-name or reported-alias matches are included; schools not matched in this snapshot are not guessed. The app matches city and state, and places selected programs from other cities in a separate State Teams section. These are college programs rather than current game listings; sponsorship may change after the source year. Official school and league club links can supplement the snapshot.
