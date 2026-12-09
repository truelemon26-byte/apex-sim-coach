// Builds shared-memory fixture dumps using the REAL struct layouts from the sims' headers,
// so decoder tests are independent of the decoder's own offset tables.
#include <cstdio>
#include <cstring>
#include <cstdint>
#include <cstddef>
#include "ams2.h"
#include "rF2State_linux.h"
#pragma pack(push,4)
struct TelFile { rF2MappedBufferVersionBlock v; rF2Telemetry t; };
struct ScoFile { rF2MappedBufferVersionBlock v; rF2Scoring s; };
#pragma pack(pop)
typedef uint16_t wchar;
#pragma pack(push,4)
typedef struct { int packetId; float gas, brake, fuel; int gear, rpms; float steerAngle, speedKmh, velocity[3], accG[3], wheelSlip[4], wheelLoad[4], wheelsPressure[4], wheelAngularSpeed[4], tyreWear[4], tyreDirtyLevel[4], tyreCoreTemperature[4], camberRAD[4], suspensionTravel[4], drs, tc, heading, pitch, roll, cgHeight, carDamage[5]; int numberOfTyresOut, pitLimiterOn; float abs, kersCharge, kersInput; int autoShifterOn; float rideHeight[2], turboBoost, ballast, airDensity, airTemp, roadTemp, localAngularVel[3], finalFF, performanceMeter; int engineBrake, ersRecoveryLevel, ersPowerLevel, ersHeatCharging, ersIsCharging; float kersCurrentKJ; int drsAvailable, drsEnabled; float brakeTemp[4], clutch; float pad[200]; } Phys;
typedef struct { int packetId, status, session; wchar currentTime[15], lastTime[15], bestTime[15], split[15]; int completedLaps, position, iCurrentTime, iLastTime, iBestTime; float sessionTimeLeft, distanceTraveled; int isInPit, currentSectorIndex, lastSectorTime, numberOfLaps; wchar tyreCompound[33]; float replayTimeMultiplier, normalizedCarPosition; int activeCars; float carCoordinates[60][3]; int carID[60]; int playerCarID; float penaltyTime; int flag, penalty, idealLineOn, isInPitLane; float surfaceGrip; int mandatoryPitDone; float windSpeed, windDirection; int isSetupMenuVisible, mainDisplayIndex, secondaryDisplayIndex, TC, TCCut, EngineMap, ABS; float fuelXLap; int rainLights, flashingLights, lightsStage; float exhaustTemperature; int wiperLV, DriverStintTotalTimeLeft, DriverStintTimeLeft, rainTyres, sessionIndex; float usedFuel; wchar deltaLapTime[15]; int iDeltaLapTime; wchar estimatedLapTime[15]; int iEstimatedLapTime, isDeltaPositive, iSplit, isValidLap; float pad[40]; } Graph;
typedef struct { wchar smVersion[15], acVersion[15]; int numberOfSessions, numCars; wchar carModel[33], track[33], playerName[33], playerSurname[33], playerNick[33]; int sectorCount; float maxTorque, maxPower; int maxRpm; float maxFuel, suspensionMaxTravel[4], tyreRadius[4], maxTurboBoost, deprecated_1, deprecated_2; int penaltiesEnabled; float aidFuelRate, aidTireRate, aidMechanicalDamage; int aidAllowTyreBlankets; float aidStability; int aidAutoClutch, aidAutoBlip, hasDRS, hasERS, hasKERS; float kersMaxJ; int engineBrakeSettingsCount, ersPowerControllerCount; float trackSPlineLength; wchar trackConfiguration[33]; float pad[60]; } Stat;
#pragma pack(pop)
static void wset(wchar* d, const char* s) { while (*s) *d++ = (wchar)*s++; *d = 0; }
template <class T> static void dump(const char* path, const T* p) { FILE* f = fopen(path, "wb"); fwrite(p, sizeof(T), 1, f); fclose(f); printf("%s %zu\n", path, sizeof(T)); }
int main(int argc, char** argv) {
  const char* dir = argc > 1 ? argv[1] : ".";
  char path[512];
  // AMS2
  static SharedMemory sm; memset(&sm, 0, sizeof sm);
  sm.mVersion = 14; sm.mGameState = 2; sm.mViewedParticipantIndex = 1; sm.mNumParticipants = 2;
  sm.mParticipantInfo[1].mWorldPosition[0] = 10; sm.mParticipantInfo[1].mWorldPosition[1] = 2; sm.mParticipantInfo[1].mWorldPosition[2] = 30;
  sm.mParticipantInfo[1].mCurrentLapDistance = 1234.5f; sm.mParticipantInfo[1].mCurrentLap = 3; sm.mParticipantInfo[1].mCurrentSector = 1;
  sm.mUnfilteredThrottle = 0.8f; sm.mUnfilteredBrake = 0.1f; sm.mUnfilteredSteering = -0.25f; sm.mUnfilteredClutch = 0;
  strcpy(sm.mCarName, "Mercedes-AMG GT3"); strcpy(sm.mTrackLocation, "Brands Hatch"); strcpy(sm.mTrackVariation, "Indy");
  sm.mTrackLength = 1929; sm.mBestLapTime = 48.5f; sm.mLastLapTime = 49.1f; sm.mCurrentTime = 20.25f;
  sm.mFuelLevel = 0.5f; sm.mFuelCapacity = 120; sm.mSpeed = 40; sm.mRpm = 7000; sm.mMaxRPM = 8500; sm.mGear = 4;
  float tt[4] = {80, 81, 78, 79}; memcpy(sm.mTyreTemp, tt, 16);
  float tw[4] = {0.1f, 0.1f, 0.05f, 0.05f}; memcpy(sm.mTyreWear, tw, 16);
  float rps[4] = {19.3f, 19.3f, 19.3f, 19.3f}; memcpy(sm.mTyreRPS, rps, 16);
  snprintf(path, sizeof path, "%s/ams2_shm.bin", dir); dump(path, &sm);
  // rF2
  static TelFile tf; memset(&tf, 0, sizeof tf);
  static ScoFile sf; memset(&sf, 0, sizeof sf);
  tf.t.mNumVehicles = 2; tf.t.mVehicles[0].mID = 7; tf.t.mVehicles[1].mID = 3;
  rF2VehicleTelemetry& v = tf.t.mVehicles[1];
  v.mElapsedTime = 345.5; v.mLapNumber = 5; v.mLapStartET = 300.0; strcpy(v.mVehicleName, "Porsche 963"); strcpy(v.mTrackName, "Circuit de la Sarthe");
  v.mPos = {100, 5, -250}; v.mLocalVel = {0, 0, -60}; v.mLocalAccel = {9.81, 0, -4.905};
  v.mGear = 6; v.mEngineRPM = 8100; v.mEngineMaxRPM = 9000; v.mUnfilteredThrottle = 1.0; v.mUnfilteredBrake = 0.0; v.mUnfilteredSteering = 0.05; v.mUnfilteredClutch = 0;
  v.mFuel = 55.5; v.mFuelCapacity = 90;
  for (int i = 0; i < 4; i++) { v.mWheels[i].mTemperature[0] = v.mWheels[i].mTemperature[1] = v.mWheels[i].mTemperature[2] = 273.15 + 85 + i; v.mWheels[i].mWear = 0.95; v.mWheels[i].mRotation = -181.8; }
  sf.s.mScoringInfo.mNumVehicles = 2; strcpy(sf.s.mScoringInfo.mTrackName, "Circuit de la Sarthe"); sf.s.mScoringInfo.mLapDist = 13626;
  sf.s.mVehicles[0].mID = 7; sf.s.mVehicles[0].mIsPlayer = 0;
  sf.s.mVehicles[1].mID = 3; sf.s.mVehicles[1].mIsPlayer = 1; sf.s.mVehicles[1].mLapDist = 2500.25; sf.s.mVehicles[1].mBestLapTime = 210.5; sf.s.mVehicles[1].mLastLapTime = 212.25; sf.s.mVehicles[1].mSector = 1; sf.s.mVehicles[1].mInPits = 0;
  snprintf(path, sizeof path, "%s/rf2_telemetry.bin", dir); dump(path, &tf);
  snprintf(path, sizeof path, "%s/rf2_scoring.bin", dir); dump(path, &sf);
  // ACC
  static Phys ph; memset(&ph, 0, sizeof ph);
  ph.packetId = 99; ph.gas = 0.0f; ph.brake = 0.9f; ph.fuel = 40; ph.gear = 4; ph.rpms = 6800; ph.steerAngle = 0.2f; ph.speedKmh = 198;
  ph.accG[0] = 0.5f; ph.accG[2] = -1.8f; float sl[4] = {2.5f, 0.1f, 0.1f, 0.1f}; memcpy(ph.wheelSlip, sl, 16);
  float core[4] = {85, 86, 80, 81}; memcpy(ph.tyreCoreTemperature, core, 16); ph.abs = 1; ph.tc = 0; ph.heading = 1.0f; ph.clutch = 1.0f;
  static Graph gr; memset(&gr, 0, sizeof gr);
  gr.packetId = 50; gr.status = 2; gr.completedLaps = 6; gr.iCurrentTime = 33500; gr.iLastTime = 88123; gr.iBestTime = 87456; gr.currentSectorIndex = 1; gr.normalizedCarPosition = 0.25f;
  gr.activeCars = 3; gr.carID[0] = 10; gr.carID[1] = 1001; gr.carID[2] = 12; gr.playerCarID = 1001; gr.carCoordinates[1][0] = -100; gr.carCoordinates[1][1] = 12; gr.carCoordinates[1][2] = 340; gr.isValidLap = 1;
  static Stat st; memset(&st, 0, sizeof st);
  wset(st.smVersion, "1.9"); wset(st.acVersion, "1.9.8"); wset(st.carModel, "porsche_992_gt3_r"); wset(st.track, "brands_hatch"); st.maxRpm = 9250; st.maxFuel = 120; st.trackSPlineLength = 3908;
  snprintf(path, sizeof path, "%s/acc_physics.bin", dir); dump(path, &ph);
  snprintf(path, sizeof path, "%s/acc_graphics.bin", dir); dump(path, &gr);
  snprintf(path, sizeof path, "%s/acc_static.bin", dir); dump(path, &st);
}
