import mongoose from 'mongoose';

const engineCodeTargetSchema = new mongoose.Schema(
  {
    engineCode: { type: String, required: true, unique: true, index: true },
    engineModel: String,
    engineSpec: String,
    partNumber: String,
    label: String,
    specVersion: { type: Number, default: 2 },
    powerLowerBand: { type: Number, required: true },
    powerUpperBand: { type: Number, default: null },
    declaredMaxPower: { type: Number, default: null },
    powerBandMinRpm: { type: Number, required: true },
    powerBandMaxRpm: { type: Number, required: true },
    torqueLowerBand: { type: Number, required: true },
    torqueUpperBand: { type: Number, default: null },
    declaredMaxTorque: { type: Number, default: null },
    torqueBandMinRpm: { type: Number, required: true },
    torqueBandMaxRpm: { type: Number, required: true },
  },
  { timestamps: true }
);

export const EngineCodeTarget = mongoose.model('EngineCodeTarget', engineCodeTargetSchema);
