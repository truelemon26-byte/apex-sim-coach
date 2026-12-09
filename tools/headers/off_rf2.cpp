#include <cstdio>
#include <cstddef>
#include <cstdint>
#include "rF2State_linux.h"
#pragma pack(push,4)
struct TelFile { rF2MappedBufferVersionBlock v; rF2Telemetry t; };
struct ScoFile { rF2MappedBufferVersionBlock v; rF2Scoring s; };
#pragma pack(pop)
#define O(T,f) printf("%s.%s=%zu\n",#T,#f,offsetof(T,f));
int main(){
printf("sizeof VehTel=%zu VehSco=%zu ScoInfo=%zu Wheel=%zu\n",sizeof(rF2VehicleTelemetry),sizeof(rF2VehicleScoring),sizeof(rF2ScoringInfo),sizeof(rF2Wheel));
O(TelFile,v.mVersionUpdateBegin) O(TelFile,v.mVersionUpdateEnd) O(TelFile,t.mNumVehicles) O(TelFile,t.mVehicles)
O(ScoFile,s.mScoringInfo) O(ScoFile,s.mVehicles)
O(rF2VehicleTelemetry,mID) O(rF2VehicleTelemetry,mElapsedTime) O(rF2VehicleTelemetry,mLapNumber) O(rF2VehicleTelemetry,mLapStartET) O(rF2VehicleTelemetry,mVehicleName) O(rF2VehicleTelemetry,mTrackName) O(rF2VehicleTelemetry,mPos) O(rF2VehicleTelemetry,mLocalVel) O(rF2VehicleTelemetry,mLocalAccel) O(rF2VehicleTelemetry,mGear) O(rF2VehicleTelemetry,mEngineRPM) O(rF2VehicleTelemetry,mUnfilteredThrottle) O(rF2VehicleTelemetry,mUnfilteredBrake) O(rF2VehicleTelemetry,mUnfilteredSteering) O(rF2VehicleTelemetry,mUnfilteredClutch) O(rF2VehicleTelemetry,mFilteredThrottle) O(rF2VehicleTelemetry,mFuel) O(rF2VehicleTelemetry,mEngineMaxRPM) O(rF2VehicleTelemetry,mFuelCapacity) O(rF2VehicleTelemetry,mWheels)
O(rF2Wheel,mWear) O(rF2Wheel,mTemperature) O(rF2Wheel,mTireCarcassTemperature) O(rF2Wheel,mRotation) O(rF2Wheel,mLateralGroundVel) O(rF2Wheel,mLongitudinalGroundVel)
O(rF2ScoringInfo,mTrackName) O(rF2ScoringInfo,mSession) O(rF2ScoringInfo,mCurrentET) O(rF2ScoringInfo,mNumVehicles) O(rF2ScoringInfo,mLapDist) O(rF2ScoringInfo,mDarkCloud) O(rF2ScoringInfo,mRaining) O(rF2ScoringInfo,mAmbientTemp) O(rF2ScoringInfo,mTrackTemp) O(rF2ScoringInfo,mMinPathWetness) O(rF2ScoringInfo,mMaxPathWetness) O(rF2ScoringInfo,mAvgPathWetness)
O(rF2VehicleScoring,mID) O(rF2VehicleScoring,mDriverName) O(rF2VehicleScoring,mVehicleName) O(rF2VehicleScoring,mTotalLaps) O(rF2VehicleScoring,mSector) O(rF2VehicleScoring,mLapDist) O(rF2VehicleScoring,mBestLapTime) O(rF2VehicleScoring,mLastLapTime) O(rF2VehicleScoring,mCurSector1) O(rF2VehicleScoring,mCurSector2) O(rF2VehicleScoring,mLastSector1) O(rF2VehicleScoring,mLastSector2) O(rF2VehicleScoring,mIsPlayer) O(rF2VehicleScoring,mControl) O(rF2VehicleScoring,mInPits) O(rF2VehicleScoring,mTimeIntoLap) O(rF2VehicleScoring,mPos)
}
