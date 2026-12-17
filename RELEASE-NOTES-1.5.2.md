# Apex Sim Coach 1.5.2: release notes

This build follows 1.5.1. Careers, saves and settings carry over. The About screen shows the version.

## Since 1.5.1

- **Fifteen more songs.** Born For The Street, Fast Lane Crown, Fast Lane Heart, Full Throttle Heart, Green Light Run, Aim Higher, Big Whip Big Steps, Big Whip Big Win, Born For This, Born To Rise, Built For The Top, Built To Win, Champion Heart, Redline Whiskey and Steel Machine play with the existing Dj Ap3Xxx tracks. Each shows the cover Liam supplied, with that cover’s artist and album under the title, and a slow pan. Reduced motion keeps the cover still. The black mp4s are not in this build. To change a cover, artist or album, edit `src/shared/soundtrackCovers.ts`.
- **The narrator talks over quieter music.** While narration or the coach voice speaks, the soundtrack eases to 25% of the music volume in about a quarter of a second, then comes back. Narrator volume defaults to full. Music volume, narrator volume and the ducked level are in Settings → Career · Audio.
- **Free Roam car bio.** The red name tile under Your car is gone. The preview stays, and under it Apex shows the car’s own ui/ui_car.json: name, tags, brand, class, country, year, parent, author, the specs line and the description. Torque and power curves draw on when the file has them, and stay still when reduced motion is on. A missing field is left out. The same bio is on the Dealership card and the Garage car page.

## Installer
- File: `ApexSimCoach-Setup-1.5.2.exe`
- SHA-256: `a56370d18c765e561bf8709121a5427e14505f8cf4131c2bf4bfd51a1a91d73d`
- Size: 291,792,493 bytes

The installer is built the same way as 1.5.1 (electron-vite, then electron-builder NSIS x64). It is unsigned.
