import mongoose from 'mongoose';

const dataPointSchema = new mongoose.Schema(
  {
    rpm: { type: Number, required: true },
    ecuRpm: Number,
    alpha: Number,
    k: Number,
    power: Number, // kW (dyno)
    correctedPower: Number, // kW (ISO corrected)
    torque: Number, // Nm (dyno)
    correctedTorque: Number, // Nm (ISO corrected)
    bsfc: Number, // g/kWh
    fuelRate: Number, // g/s
    fuelEnergyInputKw: Number, // kW (fuel chemical energy rate = g/s * 43.2 kJ/g)
    thermalEfficiencyPct: Number, // % ((power / fuelEnergyInputKw) * 100)
    waterTempIn: Number, // °C
    waterTempOut: Number, // °C
    oilTemp: Number, // °C
    oilPress: Number, // kPa
    afr: Number, // Air-Fuel Ratio
    inAirPress: Number, // kPa
    inAirTemp: Number, // °C
    exGasTemp: Number, // °C
    backPress: Number, // kPa
    tdTemp: Number, // °C
    twTemp: Number, // °C
    fuelPress: Number, // kPa
    crankPress: Number, // kPa
    atmPress: Number, // kPa
    humidity: Number, // %
  },
  { _id: false }
);

const testReportSchema = new mongoose.Schema(
  {
    machineId: { type: String, required: true, index: true },
    fileName: { type: String, required: true },
    filePath: { type: String, required: true, unique: true },
    fileModifiedAt: { type: Date },
    fileSize: { type: Number },
    weekNumber: { type: Number, required: true, index: true },
    weekLabel: { type: String, required: true },
    year: { type: Number, index: true },
    metadata: {
      testingRefNo: String,
      testingPurpose: String,
      remarks: String,
      testBench: String,
      engineType: String,
      engineCode: String,
      engineNumber: String,
      engineVariant: String,
      weather: String,
      testingDate: String,
      testedBy: String,
      fuelType: String,
      oilType: String,
      mainSoftware: String,
      overallJudgment: String,
      engineWeightKg: Number,
      totalFuelConsumptionLtr: Number,
    },
    specBands: {
      powerLowerBand: Number,
      powerUpperBand: Number,
      powerBandMinRpm: Number,
      powerBandMaxRpm: Number,
      declaredMaxPower: Number,
      torqueLowerBand: Number,
      torqueUpperBand: Number,
      torqueBandMinRpm: Number,
      torqueBandMaxRpm: Number,
      declaredMaxTorque: Number,
    },
    idlePoint: {
      ecuRpm: Number,
      waterTemp: Number,
      oilTemp: Number,
      oilPress: Number,
      afr: Number,
      fuelRate: Number,
      intakePress: Number,
      crankPress: Number,
    },
    points: [dataPointSchema],
    summary: {
      peakPower: Number,
      peakPowerRpm: Number,
      peakCorrectedPower: Number,
      peakCorrectedPowerRpm: Number,
      peakTorque: Number,
      peakTorqueRpm: Number,
      peakCorrectedTorque: Number,
      peakCorrectedTorqueRpm: Number,
      minBsfc: Number,
      minBsfcRpm: Number,
      maxThermalEfficiency: Number,
      maxThermalEfficiencyRpm: Number,
      maxFuelEnergyInputKw: Number,
      maxExGasTemp: Number,
      maxBackPress: Number,
      maxOilTemp: Number,
      maxOilPress: Number,
      avgAtmPress: Number,
      pointCount: Number,
      specStatus: { type: String, enum: ['PASS', 'WARNING', 'FAIL'], default: 'PASS' },
    },
  },
  { timestamps: true }
);

testReportSchema.index({ machineId: 1, year: 1, weekNumber: 1 });

export const TestReport = mongoose.model('TestReport', testReportSchema);
