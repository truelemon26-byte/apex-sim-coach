#include <cstdio>
#include <cstddef>
#include "ams2.h"
#define O(f) printf("%s=%zu\n",#f,offsetof(SharedMemory,f));
int main(){ printf("size=%zu pinfo=%zu\n",sizeof(SharedMemory),sizeof(ParticipantInfo));
O(mVersion) O(mBuildVersionNumber) O(mGameState) O(mSessionState) O(mRaceState) O(mViewedParticipantIndex) O(mNumParticipants) O(mParticipantInfo) O(mUnfilteredThrottle) O(mUnfilteredBrake) O(mUnfilteredSteering) O(mUnfilteredClutch) O(mCarName) O(mCarClassName) O(mTrackLocation) O(mTrackVariation) O(mTrackLength) O(mLapInvalidated) O(mBestLapTime) O(mLastLapTime) O(mCurrentTime) O(mCurrentSector1Time) O(mCurrentSector2Time) O(mCurrentSector3Time) O(mFuelLevel) O(mFuelCapacity) O(mSpeed) O(mRpm) O(mMaxRPM) O(mBrake) O(mThrottle) O(mClutch) O(mSteering) O(mGear) O(mNumGears) O(mOrientation) O(mLocalVelocity) O(mLocalAcceleration) O(mTyreTemp) O(mTyreWear) O(mTyreTreadTemp) O(mSequenceNumber) O(mBrakeTempCelsius) O(mTyreSlipSpeed) O(mTyreRPS) O(mAmbientTemperature) O(mTrackTemperature) O(mRainDensity) O(mWindSpeed)
printf("pi.mWorldPosition=%zu pi.mCurrentLapDistance=%zu pi.mCurrentLap=%zu pi.mCurrentSector=%zu pi.mLapsCompleted=%zu\n", offsetof(ParticipantInfo,mWorldPosition),offsetof(ParticipantInfo,mCurrentLapDistance),offsetof(ParticipantInfo,mCurrentLap),offsetof(ParticipantInfo,mCurrentSector),offsetof(ParticipantInfo,mLapsCompleted));
}
