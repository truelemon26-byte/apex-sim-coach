// Liam: this is the only file to edit for the supplied tracks.
// To change a cover, set `file` to the webp basename (resources/soundtrack/art/<file>.webp)
// and set `artist` and `album` to the names printed on that cover. One line per track.
// Dj Ap3Xxx's three tracks are not in this list. They stay in src/shared/soundtrack.ts.

export interface SoundtrackCover {
  /** Track id. Matches resources/soundtrack/<trackId>.mp3. */
  trackId: string
  title: string
  /** Length in seconds, from the file. */
  durationS: number
  /** Basename of resources/soundtrack/art/<file>.webp. */
  file: string
  /** Artist printed on the cover. */
  artist: string
  /** Album printed on the cover. */
  album: string
}

export const SOUNDTRACK_COVERS: SoundtrackCover[] = [
  { trackId: 'born-for-the-street', title: 'Born For The Street', durationS: 180, file: 'street-kings-no-brakes', artist: 'Street Kings', album: 'No Brakes' },
  { trackId: 'fast-lane-crown', title: 'Fast Lane Crown', durationS: 180, file: 'apex-predator-midnight-run', artist: 'Apex Predator', album: 'Midnight Run' },
  { trackId: 'fast-lane-heart', title: 'Fast Lane Heart', durationS: 195, file: 'overdrive-redline-syndicate', artist: 'Overdrive', album: 'Redline Syndicate' },
  { trackId: 'full-throttle-heart', title: 'Full Throttle Heart', durationS: 210.1, file: 'full-throttle-burning-rubber', artist: 'Full Throttle', album: 'Burning Rubber' },
  { trackId: 'green-light-run', title: 'Green Light Run', durationS: 200, file: 'kinetic-nitrous-revolution', artist: 'Kinetic', album: 'Nitrous Revolution' },
  { trackId: 'aim-higher', title: 'Aim Higher', durationS: 195, file: 'aim-higher__podium-dreams', artist: 'The Circuit', album: 'Podium Dreams' },
  { trackId: 'big-whip-big-steps', title: 'Big Whip Big Steps', durationS: 160, file: 'big-whip-big-steps__nitro-fuel-no-brakes', artist: 'Nitro Fuel', album: 'No Brakes' },
  { trackId: 'big-whip-big-win', title: 'Big Whip Big Win', durationS: 195, file: 'big-whip-big-win__victory-lap', artist: 'Speedway', album: 'Victory Lap' },
  { trackId: 'born-for-this', title: 'Born For This', durationS: 210.1, file: 'born-for-this__24-hours', artist: 'The Endurance', album: '24 Hours' },
  { trackId: 'born-to-rise', title: 'Born To Rise', durationS: 180, file: 'born-to-rise__first-place', artist: 'Apex Culture', album: 'First Place' },
  { trackId: 'built-for-the-top', title: 'Built For The Top', durationS: 210.1, file: 'built-for-the-top__pole-position', artist: 'Redline Syndicate', album: 'Pole Position' },
  { trackId: 'built-to-win', title: 'Built To Win', durationS: 210.1, file: 'built-to-win__winner-takes-all', artist: 'Streets Ahead', album: 'Winner Takes All' },
  { trackId: 'champion-heart', title: 'Champion Heart', durationS: 195, file: 'champion-heart__apex-champion', artist: 'Golden Era', album: 'Apex Champion' },
  { trackId: 'redline-whiskey', title: 'Redline Whiskey', durationS: 190, file: 'redline-whiskey__checkered-flag-gp88', artist: "Grand Prix '88", album: 'Checkered Flag' },
  { trackId: 'steel-machine', title: 'Steel Machine', durationS: 180, file: 'steel-machine__dirt-glory-overdrive', artist: 'Dirt & Glory', album: 'Overdrive' },
  // 1.5.9: three new tracks Liam added (MP4 Files folder). Album from each file's own tags; the covers name no artist.
  { trackId: 'redline-on-the-asphalt', title: 'Redline on the Asphalt', durationS: 176.7, file: 'redline-on-the-asphalt__velocity-state', artist: 'Not credited', album: 'Velocity State' },
  { trackId: 'claim-we-crown', title: 'Claim We Crown', durationS: 164.1, file: 'claim-we-crown__single', artist: 'Not credited', album: 'Single' },
  { trackId: 'velocity-of-dawn', title: 'Velocity of Dawn', durationS: 159.9, file: 'velocity-of-dawn__ascendant-pulse', artist: 'Not credited', album: 'Ascendant Pulse' },
  // v1.5.9 "trophy" folder: the covers print a title and no artist; each cover was matched to the track by its theme
  { trackId: 'blue-lights-run', title: 'Blue Lights Run', durationS: 150.1, file: 'blue-lights-run__highway-pursuit', artist: 'Not credited', album: 'Highway Pursuit' },
  { trackId: 'fast-lane-payday', title: 'Fast Lane Payday', durationS: 200.1, file: 'fast-lane-payday__redline-syndicate', artist: 'Not credited', album: 'Redline Syndicate' },
  { trackId: 'built-from-the-frame', title: 'Built From The Frame', durationS: 180.1, file: 'built-from-the-frame__illegal-stages', artist: 'Not credited', album: 'Illegal Stages' },
  { trackId: 'luxury-cruise', title: 'Luxury Cruise', durationS: 180.1, file: 'luxury-cruise__neon-overdrive', artist: 'Not credited', album: 'Neon Overdrive' },
  { trackId: 'drifting-cars', title: 'Drifting Cars', durationS: 150.1, file: 'drifting-cars__midnight-run', artist: 'Not credited', album: 'Midnight Run' }
]
