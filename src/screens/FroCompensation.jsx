import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Image,
  Alert,
  Linking,
  Platform,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  useFormik,
  FormikProvider,
  FieldArray,
  getIn,
} from "formik";
import * as Yup from "yup";
import { useDispatch } from "react-redux";
import * as Location from "expo-location";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";

import {
  commonAPICall,
  CONTEXT_HEADING,
  CREATEWILDANIMALDEPREDATIONINCIDENTDETAILS,
  SUBMITINSPECTION,
} from "../utils/utils";
import ImageBucketRN from "../utils/ImageBucketRN";
// import { commonAPICall } from "../utils/utils";

/* ============================================================
   THEME
   ============================================================ */
const GREEN = {
  deep: "#1B5E20",
  leaf: "#2E7D32",
  mid: "#43A047",
  soft: "#E8F5E9",
  pale: "#F1F8E9",
  border: "#A5D6A7",
  text: "#0F3D14",
  muted: "#5B7A5E",
  page: "#F4FAF5",
  danger: "#C62828",
  warning: "#EF6C00",
  success: "#2E7D32",
  blue: "#1565C0",
  mint: "#A5D6A7",
  ink: "#0F3D14",
};

const { width: SCREEN_W } = Dimensions.get("window");

/* ============================================================
   CONSTANTS
   ============================================================ */
const INCIDENT_TYPES = {
  CATTLE_KILL: "Cattle Kill",
  HUMAN_DEATH: "Human Death",
  HUMAN_INJURY: "Human Injury",
  CROP_DAMAGE: "Crop Damage",
  PROPERTY_DAMAGE: "Property Damage",
};

const INCIDENT_TYPE_IDS = {
  [INCIDENT_TYPES.CATTLE_KILL]: 1,
  [INCIDENT_TYPES.HUMAN_DEATH]: 2,
  [INCIDENT_TYPES.HUMAN_INJURY]: 3,
  [INCIDENT_TYPES.CROP_DAMAGE]: 4,
  [INCIDENT_TYPES.PROPERTY_DAMAGE]: 5,
};

const LOCATION_TYPES = {
  INSIDE_RF: "1",
  OUTSIDE_RF: "2",
  AGRICULTURE_LAND: "3",
  OTHERS: "4",
};

const CROP_TYPE_IDS = {
  PADDY: 1,
  SUGARCANE: 2,
  OTHER: 3,
  MANGO_COCONUT: 4,
  HORTICULTURE: 5,
};

const OFFICER_DESIGNATIONS = [
  { value: "1", label: "FRO" },
  { value: "2", label: "DFO" },
  { value: "5", label: "SUB-DFO" },
  { value: "3", label: "FSO" },
  { value: "4", label: "FBO" },
];

const CROP_TYPES = [
  { value: "PADDY", label: "Paddy" },
  { value: "SUGARCANE", label: "Sugarcane" },
  { value: "OTHER", label: "Other than Paddy & Sugarcane" },
  { value: "MANGO_COCONUT", label: "Mango & Coconut Trees" },
  { value: "HORTICULTURE", label: "Horticulture Crops" },
];

/* ============================================================
   HELPERS
   ============================================================ */
const isHumanDeath = (t) => t === INCIDENT_TYPES.HUMAN_DEATH;
const isHumanInjury = (t) => t === INCIDENT_TYPES.HUMAN_INJURY;
const isHumanCase = (t) => isHumanDeath(t) || isHumanInjury(t);
const isCattleKill = (t) => t === INCIDENT_TYPES.CATTLE_KILL;
const isCropDamage = (t) => t === INCIDENT_TYPES.CROP_DAMAGE;
const isPropertyDamage = (t) => t === INCIDENT_TYPES.PROPERTY_DAMAGE;

const yesNoToBoolean = (val) => {
  if (val === "Yes" || val === true || val === "true") return true;
  if (val === "No" || val === false || val === "false") return false;
  return null;
};

const toNumberOrNull = (val) => {
  if (val === "" || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isNaN(n) ? null : n;
};

const toInputDate = (val) => {
  if (!val) return "";
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  const m = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  return "";
};

const toInputTime = (val) => {
  if (!val) return "";
  return String(val).substring(0, 5);
};

const parseDateOnly = (str) => {
  if (!str) return null;
  const d = new Date(`${str}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const parseTimeOnly = (str) => {
  if (!str) return null;
  const parts = str.split(":");
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  const s = parts[2] ? Number(parts[2]) : 0;
  if ([h, m, s].some((n) => Number.isNaN(n))) return null;
  return { h, m, s, totalSeconds: h * 3600 + m * 60 + s };
};

const todayDateStr = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const nowTimeStr = () => {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
};

const isDateAfterToday = (str) => {
  const d = parseDateOnly(str);
  if (!d) return false;
  const today = parseDateOnly(todayDateStr());
  return d.getTime() > today.getTime();
};

const isTimeAfterNowOnToday = (timeStr, dateStr) => {
  if (!timeStr || !dateStr) return false;
  if (dateStr !== todayDateStr()) return false;
  const t = parseTimeOnly(timeStr);
  const now = parseTimeOnly(nowTimeStr());
  if (!t || !now) return false;
  return t.totalSeconds > now.totalSeconds;
};

const compareDates = (a, b) => {
  const da = parseDateOnly(a);
  const db = parseDateOnly(b);
  if (!da || !db) return 0;
  return da.getTime() === db.getTime()
    ? 0
    : da.getTime() > db.getTime()
    ? 1
    : -1;
};

const compareTimes = (a, b) => {
  const ta = parseTimeOnly(a);
  const tb = parseTimeOnly(b);
  if (!ta || !tb) return 0;
  return ta.totalSeconds === tb.totalSeconds
    ? 0
    : ta.totalSeconds > tb.totalSeconds
    ? 1
    : -1;
};

const allowNumbersOnly = (t) => t.replace(/[^0-9]/g, "");
const allowCharsAndMaxSpaces = (t) => t.replace(/[^a-zA-Z\s]/g, "");

/* ============================================================
   DYNAMIC LABELS + CALC
   ============================================================ */
const getCertifiedValueLabel = (t) => {
  if (isHumanCase(t))
    return "Certified Value (₹) — Government Doctor (Asst Civil Surgeon+)";
  if (isCattleKill(t))
    return "Certified Value (₹) — Animal Husbandry Dept.";
  if (isCropDamage(t))
    return "Certified Value (₹) — Agri / Horticulture / Revenue Team";
  if (isPropertyDamage(t))
    return "Certified Value (₹) — Tahsildar";
  return "Certified Value (₹)";
};

const getFroRecommendedValueLabel = (t, injuryType) => {
  if (isHumanDeath(t)) return "FRO Recommended (₹) — ex-gratia (G.O.Ms.29)";
  if (isHumanInjury(t)) {
    if (injuryType === "Grievous")
      return "FRO Recommended (₹) — ex-gratia + medical expenses";
    if (injuryType === "Minor")
      return "FRO Recommended (₹) — actual treatment OR ₹20,000 (lower)";
    return "FRO Recommended (₹) — human injury (G.O.Ms.29)";
  }
  if (isCattleKill(t))
    return "FRO Recommended (₹) — market value (Animal Husbandry)";
  if (isCropDamage(t))
    return "FRO Recommended (₹) — G.O.Ms.29 compensation rates";
  if (isPropertyDamage(t))
    return "FRO Recommended (₹) — Tahsildar certification";
  return "FRO Recommended (₹)";
};

const calculateCompensation = (incidentType, values) => {
  const {
    injuryType,
    medicalExpenses,
    cattleMarketValue,
    cropType,
    cropExtent,
    mangoCoconutTrees,
    horticultureLossValue,
    propertyCertifiedValue,
  } = values;

  let recommendedValue = "";
  let certifiedValueCalc = "";
  let calculationNote = "";

  if (isHumanDeath(incidentType)) {
    recommendedValue = 1000000;
    certifiedValueCalc = 1000000;
    calculationNote =
      "(G.O.Ms.29): ₹10,00,000 fixed ex-gratia for human death.";
  } else if (isHumanInjury(incidentType)) {
    if (injuryType === "Grievous") {
      recommendedValue = "";
      calculationNote =
        "(G.O.Ms.29): ₹2,00,000 ex-gratia + actual medical expenses.";
    } else if (injuryType === "Minor") {
      const treatmentCost = Number(medicalExpenses) || 0;
      recommendedValue = Math.min(treatmentCost, 20000);
      certifiedValueCalc = treatmentCost;
      calculationNote =
        "(G.O.Ms.29): Actual treatment OR ₹20,000, whichever lower.";
    }
  } else if (isCattleKill(incidentType)) {
    recommendedValue = Number(cattleMarketValue) || "";
    certifiedValueCalc = Number(cattleMarketValue) || "";
    calculationNote =
      "(G.O.Ms.29): Market value as notified by Animal Husbandry.";
  } else if (isCropDamage(incidentType)) {
    if (cropType === "PADDY") {
      recommendedValue = (Number(cropExtent) || 0) * 10000;
      certifiedValueCalc = recommendedValue;
      calculationNote = "₹10,000/acre for Paddy.";
    } else if (cropType === "SUGARCANE") {
      recommendedValue = (Number(cropExtent) || 0) * 12000;
      certifiedValueCalc = recommendedValue;
      calculationNote = "₹12,000/acre for Sugarcane.";
    } else if (cropType === "OTHER") {
      recommendedValue = (Number(cropExtent) || 0) * 10000;
      certifiedValueCalc = recommendedValue;
      calculationNote = "₹10,000/acre for Other crops.";
    } else if (cropType === "MANGO_COCONUT") {
      recommendedValue = (Number(mangoCoconutTrees) || 0) * 2000;
      certifiedValueCalc = recommendedValue;
      calculationNote = "₹2,000/tree for Mango & Coconut.";
    } else if (cropType === "HORTICULTURE") {
      const lossValue = Number(horticultureLossValue) || 0;
      certifiedValueCalc = lossValue;
      if (lossValue <= 12000) {
        recommendedValue = lossValue;
        calculationNote = "Up to ₹12,000 — full loss.";
      } else if (lossValue <= 35000) {
        recommendedValue = Math.min(Math.max(lossValue * 0.5, 12000), 24000);
        calculationNote = "₹12k–35k — 50% (min 12k, max 24k).";
      } else {
        recommendedValue = Math.min(Math.max(lossValue * 0.3, 24000), 50000);
        calculationNote = ">₹35k — 30% (min 24k, max 50k).";
      }
    }
  } else if (isPropertyDamage(incidentType)) {
    recommendedValue = Number(propertyCertifiedValue) || "";
    certifiedValueCalc = Number(propertyCertifiedValue) || "";
    calculationNote = "Certified value by Tahsildar.";
  }

  return { recommendedValue, certifiedValue: certifiedValueCalc, calculationNote };
};

/* ============================================================
   YUP SCHEMA
   ============================================================ */
const buildVerificationSchema = (incidentType) =>
  Yup.object({
    wildAnimalDepredationIncidentId: Yup.number().required(),
    incidentType: Yup.string().required("Required"),
    offenceLocationTypeId: Yup.string().required("Required"),
    otherIncidentLocation: Yup.string().when("offenceLocationTypeId", {
      is: (v) => v === LOCATION_TYPES.OTHERS,
      then: (s) => s.trim().required("Required").min(2, "Min 2 chars"),
      otherwise: (s) => s.nullable(),
    }),
    incidentDate: Yup.string()
      .required("Required")
      .test(
        "not-future",
        "Cannot be future",
        (v) => !v || !isDateAfterToday(v)
      ),
    incidentTime: Yup.string()
      .required("Required")
      .test("not-future-time", "Cannot be future time", function (v) {
        return !isTimeAfterNowOnToday(v, this.parent.incidentDate);
      }),
    inspectionDate: Yup.string()
      .required("Required")
      .test(
        "not-future",
        "Cannot be future",
        (v) => !v || !isDateAfterToday(v)
      )
      .test(
        "gte-incident",
        "Must be on/after incident date",
        function (v) {
          const { incidentDate } = this.parent;
          if (!v || !incidentDate) return true;
          return compareDates(v, incidentDate) >= 0;
        }
      ),
    inspectionTime: Yup.string()
      .required("Required")
      .test("not-future-time", "Cannot be future", function (v) {
        return !isTimeAfterNowOnToday(v, this.parent.inspectionDate);
      })
      .test(
        "gte-incident-time",
        "Must be on/after incident time",
        function (v) {
          const { incidentDate, incidentTime, inspectionDate } = this.parent;
          if (!v || !incidentDate || !incidentTime || !inspectionDate)
            return true;
          if (compareDates(inspectionDate, incidentDate) !== 0) return true;
          return compareTimes(v, incidentTime) >= 0;
        }
      ),
    otherWildAnimal: Yup.string().when("wildAnimalInvolved", {
      is: (v) => v === "7",
      then: (s) => s.trim().required("Required").min(2, "Min 2 chars"),
      otherwise: (s) => s.nullable(),
    }),
    wildAnimalInvolved: Yup.string().required("Required"),
    migrated: Yup.string().when([], {
      is: () => incidentType === INCIDENT_TYPES.CATTLE_KILL,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    injuryType: Yup.string().when([], {
      is: () => incidentType === INCIDENT_TYPES.HUMAN_INJURY,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    medicalExpenses: Yup.number().when("injuryType", {
      is: (inj) =>
        incidentType === INCIDENT_TYPES.HUMAN_INJURY &&
        (inj === "Grievous" || inj === "Minor"),
      then: (s) => s.typeError("Number").required("Required").min(0),
      otherwise: (s) => s.nullable(),
    }),
    medicalBills: Yup.mixed().when("injuryType", {
      is: (inj) =>
        incidentType === INCIDENT_TYPES.HUMAN_INJURY &&
        (inj === "Grievous" || inj === "Minor"),
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    violatedForestAct: Yup.string().when([], {
      is: () => isHumanCase(incidentType),
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    deathByWildAnimal: Yup.mixed().when([], {
      is: () => isHumanCase(incidentType),
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    froPresent: Yup.mixed().when([], {
      is: () => isHumanDeath(incidentType),
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    nextOfKin: Yup.mixed().when([], {
      is: () => isHumanDeath(incidentType),
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    cropType: Yup.string().when([], {
      is: () => incidentType === INCIDENT_TYPES.CROP_DAMAGE,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    cropExtent: Yup.number().when("cropType", {
      is: (ct) =>
        incidentType === INCIDENT_TYPES.CROP_DAMAGE &&
        ["PADDY", "SUGARCANE", "OTHER"].includes(ct),
      then: (s) => s.typeError("Number").required("Required").min(0),
      otherwise: (s) => s.nullable(),
    }),
    mangoCoconutTrees: Yup.number().when("cropType", {
      is: (ct) =>
        incidentType === INCIDENT_TYPES.CROP_DAMAGE &&
        ct === "MANGO_COCONUT",
      then: (s) => s.typeError("Number").required("Required").min(0),
      otherwise: (s) => s.nullable(),
    }),
    horticultureLossValue: Yup.number().when("cropType", {
      is: (ct) =>
        incidentType === INCIDENT_TYPES.CROP_DAMAGE &&
        ct === "HORTICULTURE",
      then: (s) => s.typeError("Number").required("Required").min(0),
      otherwise: (s) => s.nullable(),
    }),
    isLandEncroached: Yup.string().when([], {
      is: () => incidentType === INCIDENT_TYPES.CROP_DAMAGE,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    caseBookedUnderAct: Yup.string().when([], {
      is: () => incidentType === INCIDENT_TYPES.CROP_DAMAGE,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    poachingReported: Yup.string().when([], {
      is: () => incidentType === INCIDENT_TYPES.CROP_DAMAGE,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    certifiedValue: Yup.number()
      .typeError("Number")
      .required("Required")
      .min(0),
    froRecommendedValue: Yup.number()
      .typeError("Number")
      .required("Required")
      .min(0),
    inspectionOfficers: Yup.array()
      .of(
        Yup.object({
          officerName: Yup.string()
            .trim()
            .required("Required")
            .min(2, "Min 2 chars"),
          officerDesignation: Yup.string().required("Required"),
        })
      )
      .min(1, "At least one officer"),
    inspectionPhotos: Yup.array()
      .of(
        Yup.object({
          photoUrl: Yup.mixed().required("Required"),
          photoLatitude: Yup.string().required("Required"),
          photoLongitude: Yup.string().required("Required"),
        })
      )
      .min(1, "At least one photo"),
    vssFile: Yup.mixed().required("Required"),
    fieldInspectionReport: Yup.mixed().required("Required"),
    panchanamaReport: Yup.mixed().required("Required"),
    postmortemReport: Yup.mixed().when([], {
      is: () =>
        [INCIDENT_TYPES.CATTLE_KILL, INCIDENT_TYPES.HUMAN_DEATH].includes(
          incidentType
        ),
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    familyMemberCertificate: Yup.mixed().when([], {
      is: () => incidentType === INCIDENT_TYPES.HUMAN_DEATH,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    doctorCertificate: Yup.mixed().when([], {
      is: () => isHumanCase(incidentType),
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    agricultureHorticultureCertificate: Yup.mixed().when([], {
      is: () => incidentType === INCIDENT_TYPES.CROP_DAMAGE,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    pattadharPassbook: Yup.mixed().when([], {
      is: () => incidentType === INCIDENT_TYPES.CROP_DAMAGE,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    tahsildarCertificate: Yup.mixed().when([], {
      is: () => incidentType === INCIDENT_TYPES.PROPERTY_DAMAGE,
      then: (s) => s.required("Required"),
      otherwise: (s) => s.nullable(),
    }),
    uploadLocationMap: Yup.mixed().nullable(),
    froRemarksObservations: Yup.string()
      .trim()
      .required("Required")
      .min(5, "Min 5 chars")
      .max(1000, "Max 1000 chars"),
  });

/* ============================================================
   PAYLOAD BUILDER
   ============================================================ */
const buildPayload = (values, incidentType) => {
  const payload = {};
  payload.deathByWildAnimal = values.deathByWildAnimal;
  payload.nextOfKin = values.nextOfKin;
  payload.wildAnimalDepredationIncidentId =
    values.wildAnimalDepredationIncidentId;
  payload.offenceLocationTypeId = toNumberOrNull(values.offenceLocationTypeId);
  payload.inspectionDate = values.inspectionDate || null;
  payload.inspectionTime = values.inspectionTime
    ? `${values.inspectionTime}:00`
    : null;
  payload.certifiedValue = toNumberOrNull(values.certifiedValue);
  payload.froRecommendedValue = toNumberOrNull(values.froRecommendedValue);
  payload.froRemarksObservations = values.froRemarksObservations || null;
  payload.inspectionOfficers = (values.inspectionOfficers || []).map((o) => ({
    officerName: o.officerName || "",
    officerDesignation: toNumberOrNull(o.officerDesignation),
  }));
  payload.inspectionPhotos = (values.inspectionPhotos || []).map((p) => ({
    photoUrl: p.photoUrl || "",
    photoLatitude: p.photoLatitude || "",
    photoLongitude: p.photoLongitude || "",
  }));
  payload.fieldInspectionReport = values.fieldInspectionReport || null;
  payload.vssFile = values.vssFile || null;
  payload.panchanamaReport = values.panchanamaReport || null;
  payload.postmortemReport = [
    INCIDENT_TYPES.CATTLE_KILL,
    INCIDENT_TYPES.HUMAN_DEATH,
  ].includes(incidentType)
    ? values.postmortemReport || null
    : null;
  payload.familyMemberCertificate = isHumanDeath(incidentType)
    ? values.familyMemberCertificate || null
    : null;
  payload.doctorCertificate = isHumanCase(incidentType)
    ? values.doctorCertificate || null
    : null;
  payload.agricultureHorticultureCertificate = isCropDamage(incidentType)
    ? values.agricultureHorticultureCertificate || null
    : null;
  payload.tahsildarCertificate = isPropertyDamage(incidentType)
    ? values.tahsildarCertificate || null
    : null;
  payload.incidentTypeId = INCIDENT_TYPE_IDS[incidentType] || null;
  payload.incidentLocationTypeId = toNumberOrNull(
    values.offenceLocationTypeId
  );
  payload.otherIncidentLocation =
    values.offenceLocationTypeId === LOCATION_TYPES.OTHERS
      ? values.otherIncidentLocation || null
      : null;
  payload.incidentDate = values.incidentDate || null;
  payload.incidentTime = values.incidentTime
    ? `${values.incidentTime}:00`
    : null;
  payload.wildAnimalId = toNumberOrNull(values.wildAnimalInvolved);
  payload.otherWildAnimal =
    values.wildAnimalInvolved === "7" ? values.otherWildAnimal || null : null;
  payload.incidentPhotos = [];
  payload.migrated = isCattleKill(incidentType)
    ? yesNoToBoolean(values.migrated)
    : null;
  payload.cattleTypeId = null;
  payload.otherCattleType = null;
  payload.noOfCattleKilled = null;
  payload.injuryType = isHumanInjury(incidentType)
    ? values.injuryType || null
    : null;
  payload.medicalExpenses = isHumanInjury(incidentType)
    ? toNumberOrNull(values.medicalExpenses)
    : null;
  payload.medicalBills = isHumanInjury(incidentType)
    ? values.medicalBills || null
    : null;
  payload.forestActViolation = isHumanCase(incidentType)
    ? yesNoToBoolean(values.violatedForestAct)
    : null;
  if (isCropDamage(incidentType)) {
    payload.cropTypeId = CROP_TYPE_IDS[values.cropType] || null;
    payload.otherCropType =
      values.cropType === "OTHER" ? values.otherCropType || null : null;
    payload.horticultureCropType =
      values.cropType === "HORTICULTURE"
        ? values.horticultureLossValue || null
        : null;
  } else {
    payload.cropTypeId = null;
    payload.otherCropType = null;
    payload.horticultureCropType = null;
  }
  const { recommendedValue } = calculateCompensation(incidentType, values);
  payload.compensationAmount = toNumberOrNull(
    recommendedValue !== "" ? recommendedValue : values.froRecommendedValue
  );
  return payload;
};

/* ============================================================
   DOCUMENT CONFIG
   ============================================================ */
const getDocumentConfig = (incidentType) => {
  const docs = [
    { name: "vssFile", label: "VSS Fund Application", showFor: "all", required: true },
    { name: "fieldInspectionReport", label: "Field Inspection Report", showFor: "all", required: true },
    { name: "panchanamaReport", label: "Panchanama Report", showFor: "all", required: true },
    {
      name: "postmortemReport",
      label: "Postmortem Report",
      showFor: [INCIDENT_TYPES.CATTLE_KILL, INCIDENT_TYPES.HUMAN_DEATH],
      required: true,
    },
    {
      name: "familyMemberCertificate",
      label: "Family Member Certificate",
      showFor: [INCIDENT_TYPES.HUMAN_DEATH],
      required: true,
    },
    {
      name: "doctorCertificate",
      label: "Doctor Certificate",
      showFor: [INCIDENT_TYPES.HUMAN_DEATH, INCIDENT_TYPES.HUMAN_INJURY],
      required: true,
    },
    {
      name: "pattadharPassbook",
      label: "Pattadhar Passbook",
      showFor: [INCIDENT_TYPES.CROP_DAMAGE],
      required: true,
    },
    {
      name: "agricultureHorticultureCertificate",
      label: "Agriculture / Horticulture Certificate",
      showFor: [INCIDENT_TYPES.CROP_DAMAGE],
      required: true,
    },
    {
      name: "tahsildarCertificate",
      label: "Tahsildar Certificate",
      showFor: [INCIDENT_TYPES.PROPERTY_DAMAGE],
      required: true,
    },
    {
      name: "uploadLocationMap",
      label: "Upload Location Map",
      showFor: "all",
      required: false,
    },
  ];
  return docs.filter((doc) => {
    if (doc.showFor === "all") return true;
    return doc.showFor.includes(incidentType);
  });
};

/* ============================================================
   MAIN COMPONENT
   ============================================================ */
function FroCompensation({ navigation }) {
  const dispatch = useDispatch();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const [showView, setShowView] = useState(false);
  const [viewRow, setViewRow] = useState(null);

  async function GetData() {
    try {
      setLoading(true);
      const res = await commonAPICall(
        CREATEWILDANIMALDEPREDATIONINCIDENTDETAILS,
        {},
        "get",
        dispatch
      );
      if (res?.status === 200) {
        setData(res.data?.WildAnimalDepredationIncidentDetails || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    GetData();
  }, []);

  const handleVerifyClick = (row) => {
    setSelectedRow(row);
    setShowModal(true);
  };
  const openView = (row) => {
    setViewRow(row);
    setShowView(true);
  };
  const closeView = () => {
    setShowView(false);
    setViewRow(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.headerWrap}>
        <View style={styles.headerCard}>
          <TouchableOpacity
            style={styles.headerIconBadge}
            onPress={() => navigation?.goBack?.()}
          >
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              FRO Compensation
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {CONTEXT_HEADING}
            </Text>
          </View>
          <View style={styles.headerDot} />
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator size="large" color={GREEN.leaf} />
            <Text style={{ marginTop: 8, color: GREEN.muted }}>
              Loading incidents…
            </Text>
          </View>
        ) : data.length === 0 ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <Ionicons name="file-tray-outline" size={40} color={GREEN.muted} />
            <Text style={{ color: GREEN.muted, marginTop: 8 }}>
              No records found
            </Text>
          </View>
        ) : (
          data.map((row, index) => {
            const rowId = row.wildAnimalDepredationIncidentId ?? index;
            const verified = [3, 4, 5].includes(Number(row.status_id));
            return (
              <View key={rowId} style={styles.rowCard}>
                <View style={styles.rowHeader}>
                  <Text style={styles.rowIndex}>#{index + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {row.applicant_full_name || "—"}
                    </Text>
                    <Text style={styles.rowSub}>
                      Aadhaar: {row.aadhaar_no || "—"}
                    </Text>
                    <Text style={styles.rowSub}>
                      Mobile: {row.primary_mobile_no || "—"}
                    </Text>
                  </View>
                </View>
                <View style={styles.rowBadgeRow}>
                  {row.incident_type_name && (
                    <View style={[styles.badge, { backgroundColor: GREEN.info }]}>
                      <Text style={styles.badgeText}>
                        {row.incident_type_name}
                      </Text>
                    </View>
                  )}
                  {row.incident_date && (
                    <View style={[styles.badge, { backgroundColor: "#6C757D" }]}>
                      <Text style={styles.badgeText}>{row.incident_date}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.smallBtn, { backgroundColor: GREEN.info }]}
                    onPress={() => openView(row)}
                  >
                    <Ionicons name="eye-outline" size={14} color="#fff" />
                    <Text style={styles.smallBtnText}>View</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.smallBtn,
                      {
                        backgroundColor: verified
                          ? "#9E9E9E"
                          : GREEN.leaf,
                      },
                    ]}
                    disabled={verified}
                    onPress={() => handleVerifyClick(row)}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={14}
                      color="#fff"
                    />
                    <Text style={styles.smallBtnText}>
                      {verified ? "Verified" : "Verify"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {showModal && (
        <VerifyModal
          visible={showModal}
          onClose={() => {
            setShowModal(false);
            setSelectedRow(null);
          }}
          row={selectedRow}
          onSuccess={GetData}
          dispatch={dispatch}
        />
      )}

      <ViewDetailsModal
        visible={showView}
        onClose={closeView}
        row={viewRow}
      />
    </SafeAreaView>
  );
}

export default FroCompensation;

/* ============================================================
   VIEW DETAILS MODAL
   ============================================================ */
const prettyLabel = (k) =>
  k
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bId\b/gi, "")
    .trim();

const isUrl = (v) =>
  typeof v === "string" &&
  (v.startsWith("http://") || v.startsWith("https://"));
const isImageUrl = (v) =>
  isUrl(v) && /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test(v);

const OFFICER_DESIGNATION_LABELS = OFFICER_DESIGNATIONS.reduce(
  (acc, d) => ({ ...acc, [d.value]: d.label }),
  {}
);
const STATUS_LABELS = {
  "1": "Pending",
  "2": "In Progress",
  "3": "Verified",
  "4": "Rejected",
};
const LOCATION_TYPE_LABELS = {
  "1": "Inside Reserved Forest",
  "2": "Outside Reserved Forest",
  "3": "Agriculture Land",
  "4": "Others",
  "5": "Inside Sanctuary",
  "6": "Inside National Park",
};
const ID_FIELDS_WITH_NAME = [
  "state_id",
  "district_id",
  "mandal_id",
  "village_id",
  "incident_type_id",
  "incident_location_type_id",
  "offence_location_type_id",
  "wild_animal_id",
  "cattle_type_id",
  "crop_type_id",
];

const resolveDisplayValue = (key, value) => {
  if (
    (key === "incident_location_type_id" ||
      key === "offence_location_type_id") &&
    LOCATION_TYPE_LABELS[value]
  )
    return LOCATION_TYPE_LABELS[value];
  if (key === "status_id" && STATUS_LABELS[value])
    return STATUS_LABELS[value];
  if (key === "officer_designation" && OFFICER_DESIGNATION_LABELS[value])
    return OFFICER_DESIGNATION_LABELS[value];
  return value;
};

function buildSections(row) {
  if (!row) return [];
  const used = new Set();
  const incidentType = row.incident_type_name;
  const pick = (keys) => {
    const obj = {};
    keys.forEach((k) => {
      if (k in row) {
        if (ID_FIELDS_WITH_NAME.includes(k)) {
          const nameKey = k.replace(/_id$/, "_name");
          if (nameKey in row) {
            used.add(k);
            return;
          }
        }
        obj[k] = resolveDisplayValue(k, row[k]);
        used.add(k);
      }
    });
    return obj;
  };

  const sections = [
    {
      title: "Applicant Details",
      icon: "person-outline",
      fields: pick([
        "applicant_full_name",
        "parent_spouse_name",
        "gender",
        "aadhaar_no",
        "primary_mobile_no",
        "secondary_mobile_no",
        "applicant_photo",
        "aadhaar_copy",
      ]),
    },
    {
      title: "Incident Details",
      icon: "alert-circle-outline",
      fields: pick([
        "application_no",
        "incident_type_name",
        "incident_date",
        "incident_time",
        "incident_location_name",
        "incident_location_type_id",
        "other_incident_location",
        "offence_location_name",
        "offence_location_type_id",
        "wild_animal_name",
        "other_wild_animal",
        "cattle_type_name",
        "other_cattle_type",
        "no_of_cattle_killed",
        "crop_type_name",
        "other_crop_type",
        "horticulture_crop_type",
      ]),
    },
    {
      title: "Location Details",
      icon: "location-outline",
      fields: pick([
        "state_name",
        "district_name",
        "mandal_name",
        "village_name",
        "pincode",
        "door_flat_no",
      ]),
    },
    {
      title: "Inspection Details",
      icon: "search-outline",
      fields: pick([
        "incident_date",
        "incident_time",
        "inspection_date",
        "inspection_time",
        "inspection_location",
        "inspection_officers",
        "field_inspection_report",
        "inspection_photos",
      ]),
    },
  ];

  if (isCattleKill(incidentType))
    sections.push({
      title: "Cattle Kill Details",
      icon: "paw-outline",
      fields: pick(["migrated", "cattle_market_value"]),
    });

  if (isHumanCase(incidentType)) {
    const f = {};
    if (isHumanDeath(incidentType) && "fro_present" in row) {
      f.fro_present = row.fro_present;
      used.add("fro_present");
    }
    if (isHumanInjury(incidentType)) {
      ["injury_type", "medical_expenses", "medical_bills"].forEach((k) => {
        if (k in row) {
          f[k] = row[k];
          used.add(k);
        }
      });
    }
    if ("violated_forest_act" in row) {
      f.violated_forest_act = row.violated_forest_act;
      used.add("violated_forest_act");
    }
    if (Object.keys(f).length)
      sections.push({
        title: isHumanDeath(incidentType)
          ? "Human Death Details"
          : "Human Injury Details",
        icon: "heart-outline",
        fields: f,
      });
  }

  if (isCropDamage(incidentType))
    sections.push({
      title: "Crop Damage Details",
      icon: "leaf-outline",
      fields: pick([
        "wild_animal_involved",
        "crop_type",
        "crop_extent",
        "mango_coconut_trees",
        "horticulture_loss_value",
        "is_land_encroached",
        "case_booked_under_act",
        "poaching_reported",
      ]),
    });

  if (isPropertyDamage(incidentType))
    sections.push({
      title: "Property Damage Details",
      icon: "home-outline",
      fields: pick(["property_certified_value"]),
    });

  sections.push({
    title: "Compensation Summary",
    icon: "cash-outline",
    fields: pick(["certified_value", "fro_recommended_value"]),
  });
  sections.push({
    title: "FRO Recommendation",
    icon: "person-circle-outline",
    fields: pick(["fro_remarks_observations"]),
  });
  sections.push({
    title: "DFO Decision",
    icon: "gavel-outline",
    fields: pick([
      "dfo_decision",
      "dfo_final_remarks",
      "sanctioned_amount",
      "status_name",
    ]),
  });
  sections.push({
    title: "Bank Details",
    icon: "card-outline",
    fields: pick([
      "bank_name",
      "branch_name",
      "account_number",
      "ifsc_code",
      "bank_passbook_name",
    ]),
  });
  sections.push({
    title: "Supporting Documents",
    icon: "attach-outline",
    fields: pick([
      "panchanama_report",
      "postmortem_report",
      "doctor_certificate",
      "tahsildar_certificate",
      "agriculture_horticulture_certificate",
      "family_member_certificate",
      "incident_photos",
    ]),
  });

  const remaining = {};
  Object.keys(row).forEach((k) => {
    if (!used.has(k)) {
      if (ID_FIELDS_WITH_NAME.includes(k)) {
        const nameKey = k.replace(/_id$/, "_name");
        if (nameKey in row) return;
      }
      remaining[k] = resolveDisplayValue(k, row[k]);
    }
  });
  if (Object.keys(remaining).length)
    sections.push({
      title: "Other Details",
      icon: "information-circle-outline",
      fields: remaining,
    });

  return sections.filter((s) => Object.keys(s.fields).length > 0);
}

function renderPrimitive(key, value) {
  if (value === null || value === undefined || value === "")
    return <Text style={styles.muted}>—</Text>;
  if (isUrl(value)) {
    if (isImageUrl(value)) {
      return (
        <TouchableOpacity onPress={() => Linking.openURL(value)}>
          <Image source={{ uri: value }} style={styles.docImg} />
          <Text style={styles.linkText}>View file</Text>
        </TouchableOpacity>
      );
    }
    return (
      <TouchableOpacity onPress={() => Linking.openURL(value)}>
        <Text style={styles.linkText}>View file</Text>
      </TouchableOpacity>
    );
  }
  if (typeof value === "boolean")
    return <Text style={styles.valueText}>{value ? "Yes" : "No"}</Text>;
  return <Text style={styles.valueText}>{String(value)}</Text>;
}

function renderArray(key, arr) {
  if (!arr || arr.length === 0) return <Text style={styles.muted}>—</Text>;
  const isObjectArray = arr.every(
    (it) => it && typeof it === "object" && !Array.isArray(it)
  );
  if (isObjectArray) {
    if (
      arr[0].officerName !== undefined ||
      arr[0].officer_name !== undefined ||
      arr[0].officerDesignation !== undefined
    ) {
      return (
        <View>
          {arr.map((o, i) => {
            const name = o.officerName || o.officer_name || "—";
            const desig =
              o.officerDesignation || o.officer_designation || "";
            const label = OFFICER_DESIGNATION_LABELS[desig] || desig;
            return (
              <View key={i} style={styles.subItem}>
                <Text style={styles.subItemName}>{name}</Text>
                {label ? <Text style={styles.subItemSub}>{label}</Text> : null}
              </View>
            );
          })}
        </View>
      );
    }
    if (
      arr[0].photoUrl !== undefined ||
      arr[0].photo_url !== undefined
    ) {
      return (
        <View style={styles.photoGrid}>
          {arr.map((p, i) => {
            const url = p.photoUrl || p.photo_url;
            const lat = p.photoLatitude || p.photo_latitude;
            const lng = p.photoLongitude || p.photo_longitude;
            if (!url) return null;
            return (
              <TouchableOpacity
                key={i}
                style={styles.photoTile}
                onPress={() => Linking.openURL(url)}
              >
                <Image source={{ uri: url }} style={styles.docImg} />
                {(lat || lng) && (
                  <Text style={styles.photoCoords} numberOfLines={1}>
                    {lat}, {lng}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      );
    }
    const allKeys = Array.from(
      arr.reduce((s, o) => {
        Object.keys(o).forEach((k) => s.add(k));
        return s;
      }, new Set())
    );
    return (
      <View>
        {arr.map((it, i) => (
          <View key={i} style={styles.subItem}>
            <Text style={styles.subItemHeader}>Item {i + 1}</Text>
            {allKeys.map((k) => (
              <View key={k} style={styles.subItemRow}>
                <Text style={styles.subItemKey}>{prettyLabel(k)}:</Text>
                <View style={{ flex: 1 }}>{renderPrimitive(k, it[k])}</View>
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View>
      {arr.map((it, i) => (
        <View key={i} style={styles.subItemRow}>
          <Text style={styles.subItemKey}>• </Text>
          {renderPrimitive(key, it)}
        </View>
      ))}
    </View>
  );
}

function renderValue(key, value) {
  if (value === null || value === undefined || value === "")
    return <Text style={styles.muted}>—</Text>;
  if (Array.isArray(value)) return renderArray(key, value);
  if (typeof value === "string" && /^[\[{]/.test(value.trim())) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return renderArray(key, parsed);
      if (parsed && typeof parsed === "object") {
        return (
          <View style={styles.subItem}>
            {Object.entries(parsed).map(([k, v]) => (
              <View key={k} style={styles.subItemRow}>
                <Text style={styles.subItemKey}>{prettyLabel(k)}: </Text>
                <View style={{ flex: 1 }}>{renderValue(k, v)}</View>
              </View>
            ))}
          </View>
        );
      }
    } catch {}
  }
  if (typeof value === "boolean")
    return <Text style={styles.valueText}>{value ? "Yes" : "No"}</Text>;
  if (typeof value === "object") {
    return (
      <View style={styles.subItem}>
        {Object.entries(value).map(([k, v]) => (
          <View key={k} style={styles.subItemRow}>
            <Text style={styles.subItemKey}>{prettyLabel(k)}: </Text>
            <View style={{ flex: 1 }}>{renderValue(k, v)}</View>
          </View>
        ))}
      </View>
    );
  }
  return renderPrimitive(key, value);
}

function ViewDetailsModal({ visible, onClose, row }) {
  const sections = buildSections(row);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: GREEN.page }}>
        <View style={styles.modalHeaderBar}>
          <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
            <Ionicons name="close" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.modalHeaderText} numberOfLines={1}>
            {row?.application_no || "Incident Details"}
          </Text>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14 }}>
          {row ? (
            sections.map((section, idx) => (
              <View key={idx} style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Ionicons name={section.icon} size={14} color="#fff" />
                  <Text style={styles.sectionHeaderText}>
                    {section.title}
                  </Text>
                </View>
                <View style={{ padding: 10 }}>
                  {Object.entries(section.fields).map(([k, v]) => (
                    <View key={k} style={styles.fieldRow}>
                      <Text style={styles.fieldKey}>
                        {prettyLabel(k).toUpperCase()}
                      </Text>
                      <View>{renderValue(k, v)}</View>
                    </View>
                  ))}
                </View>
              </View>
            ))
          ) : (
            <Text style={{ color: GREEN.muted, textAlign: "center" }}>
              No details available
            </Text>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/* ============================================================
   RADIO GROUP
   ============================================================ */
function RadioGroup({ name, options, formik }) {
  return (
    <View style={styles.radioRow}>
      {options.map((opt) => {
        const selected = String(formik.values[name]) === String(opt.value);
        return (
          <TouchableOpacity
            key={opt.value}
            style={styles.radioItem}
            onPress={() => formik.setFieldValue(name, opt.value)}
          >
            <View
              style={[
                styles.radioCircle,
                selected && styles.radioCircleActive,
              ]}
            >
              {selected && <View style={styles.radioDot} />}
            </View>
            <Text style={styles.radioLabel}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const YES_NO = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];
const TRUE_FALSE = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];

/* ============================================================
   VERIFY MODAL
   ============================================================ */
function VerifyModal({ visible, onClose, row, onSuccess, dispatch }) {
  const [incidentType, setIncidentType] = useState(
    row?.incident_type_name || ""
  );
  const [showDatePicker, setShowDatePicker] = useState(null);
  const [showTimePicker, setShowTimePicker] = useState(null);

  const formik = useFormik({
    initialValues: {
      wildAnimalDepredationIncidentId:
        row?.wildAnimalDepredationIncidentId ||
        row?.wild_animal_depredation_incident_id ||
        0,
      incidentType: row?.incident_type_name || "",
      offenceLocationTypeId: row?.offence_location_type_id
        ? String(row.offence_location_type_id)
        : "",
      otherIncidentLocation: row?.other_incident_location || "",
      incidentDate: toInputDate(row?.incident_date),
      incidentTime: toInputTime(row?.incident_time),
      inspectionDate: toInputDate(row?.inspection_date),
      inspectionTime: toInputTime(row?.inspection_time),
      wildAnimalInvolved:
        row?.wild_animal_id !== null && row?.wild_animal_id !== undefined
          ? String(row.wild_animal_id)
          : "",
      otherWildAnimal: row?.other_wild_animal || "",
      migrated: "",
      cattleMarketValue: "",
      froPresent: "",
      injuryType: "",
      medicalExpenses: "",
      medicalBills: null,
      violatedForestAct: "",
      deathByWildAnimal: "",
      nextOfKin: "",
      cropType: "",
      cropExtent: "",
      mangoCoconutTrees: "",
      horticultureLossValue: "",
      otherCropType: "",
      propertyCertifiedValue: "",
      certifiedValue: row?.certified_value ?? "",
      froRecommendedValue: row?.fro_recommended_value ?? "",
      isLandEncroached: "",
      caseBookedUnderAct: "",
      poachingReported: "",
      inspectionOfficers: [{ officerName: "", officerDesignation: "" }],
      inspectionPhotos: [
        { photoUrl: null, photoLatitude: "", photoLongitude: "" },
      ],
      vssFile: null,
      fieldInspectionReport: null,
      panchanamaReport: null,
      postmortemReport: null,
      familyMemberCertificate: null,
      doctorCertificate: null,
      agricultureHorticultureCertificate: null,
      pattadharPassbook: null,
      tahsildarCertificate: null,
      uploadLocationMap: null,
      froRemarksObservations: "",
    },
    validationSchema: buildVerificationSchema(incidentType),
    onSubmit: async (values) => {
      const payload = buildPayload(values, values.incidentType);
      const res = await commonAPICall(
        SUBMITINSPECTION,
        payload,
        "post",
        dispatch
      );
      if (res?.status === 200) {
        formik.resetForm();
        onClose();
        onSuccess?.();
        Alert.alert("Success", "Verification submitted successfully.");
      }
    },
  });

  /* Prefill geo coords on mount */
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const lat = pos.coords.latitude.toFixed(8);
        const lng = pos.coords.longitude.toFixed(8);
        const updated = formik.values.inspectionPhotos.map((p) => ({
          ...p,
          photoLatitude: p.photoLatitude || lat,
          photoLongitude: p.photoLongitude || lng,
        }));
        formik.setFieldValue("inspectionPhotos", updated);
      } catch {}
    })();
    // eslint-disable-next-line
  }, []);

  /* Auto-calc compensation */
  useEffect(() => {
    const { certifiedValue, recommendedValue } = calculateCompensation(
      incidentType,
      formik.values
    );
    const setIfEmpty = (val, cur, f) => {
      if (val === "" || val === null || val === undefined) return;
      if (cur === "" || cur === null || cur === undefined)
        formik.setFieldValue(f, val);
    };
    if (isHumanDeath(incidentType)) {
      setIfEmpty(certifiedValue, formik.values.certifiedValue, "certifiedValue");
      setIfEmpty(
        recommendedValue,
        formik.values.froRecommendedValue,
        "froRecommendedValue"
      );
    } else if (isHumanInjury(incidentType) && formik.values.injuryType) {
      setIfEmpty(certifiedValue, formik.values.certifiedValue, "certifiedValue");
      setIfEmpty(
        recommendedValue,
        formik.values.froRecommendedValue,
        "froRecommendedValue"
      );
    } else if (isCropDamage(incidentType) && formik.values.cropType) {
      setIfEmpty(certifiedValue, formik.values.certifiedValue, "certifiedValue");
      setIfEmpty(
        recommendedValue,
        formik.values.froRecommendedValue,
        "froRecommendedValue"
      );
    } else if (
      isPropertyDamage(incidentType) &&
      formik.values.propertyCertifiedValue
    ) {
      setIfEmpty(
        formik.values.propertyCertifiedValue,
        formik.values.certifiedValue,
        "certifiedValue"
      );
      setIfEmpty(
        formik.values.propertyCertifiedValue,
        formik.values.froRecommendedValue,
        "froRecommendedValue"
      );
    } else if (isCattleKill(incidentType) && formik.values.cattleMarketValue) {
      setIfEmpty(
        formik.values.cattleMarketValue,
        formik.values.certifiedValue,
        "certifiedValue"
      );
      setIfEmpty(
        formik.values.cattleMarketValue,
        formik.values.froRecommendedValue,
        "froRecommendedValue"
      );
    }
    // eslint-disable-next-line
  }, [
    incidentType,
    formik.values.injuryType,
    formik.values.medicalExpenses,
    formik.values.cropType,
    formik.values.cropExtent,
    formik.values.mangoCoconutTrees,
    formik.values.horticultureLossValue,
    formik.values.propertyCertifiedValue,
    formik.values.cattleMarketValue,
  ]);

  const documentConfig = getDocumentConfig(incidentType);
  const { calculationNote } = calculateCompensation(
    incidentType,
    formik.values
  );
  const certifiedValueLabel = getCertifiedValueLabel(incidentType);
  const froRecommendedValueLabel = getFroRecommendedValueLabel(
    incidentType,
    formik.values.injuryType
  );

  const err = (name) => {
    const t = getIn(formik.touched, name);
    const e = getIn(formik.errors, name);
    return t && e ? <Text style={styles.errorText}>{String(e)}</Text> : null;
  };

  const setField = (name, value) => formik.setFieldValue(name, value);

  const openDatePicker = (field) => setShowDatePicker(field);
  const openTimePicker = (field) => setShowTimePicker(field);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: GREEN.page }}>
        <View style={styles.modalHeaderBar}>
          <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
            <Ionicons name="close" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.modalHeaderText} numberOfLines={1}>
            FRO Verification
          </Text>
        </View>

        <FormikProvider value={formik}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 14 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* ===== Applicant summary ===== */}
            <SectionHeader icon="person-outline" title="Applicant Details" />
            <View style={styles.summaryCard}>
              <SummaryRow label="Applicant" value={row?.applicant_full_name} />
              <SummaryRow label="Aadhaar" value={row?.aadhaar_no} />
              <SummaryRow label="Mobile" value={row?.primary_mobile_no} />
              <SummaryRow label="Incident Type" value={row?.incident_type_name} />
              <SummaryRow
                label="Animal"
                value={row?.wild_animal_name || row?.other_wild_animal}
              />
              <SummaryRow label="Incident Date" value={row?.incident_date} />
              <SummaryRow
                label="Location"
                value={row?.incident_location_name}
              />
              <SummaryRow
                label="Address"
                value={`${row?.village_name || ""} (V), ${
                  row?.mandal_name || ""
                } (M), ${row?.district_name || ""} (Dist) - ${
                  row?.pincode || ""
                }`}
              />
            </View>

            {/* ===== Inspection details ===== */}
            <SectionHeader icon="information-circle-outline" title="Inspection Details" />

            <Field label="Incident Type *">
              <View style={styles.pickerBox}>
                <Picker
                  selectedValue={formik.values.incidentType}
                  onValueChange={(v) => {
                    setField("incidentType", v);
                    setIncidentType(v);
                    [
                      "offenceLocationTypeId",
                      "otherIncidentLocation",
                      "wildAnimalInvolved",
                      "otherWildAnimal",
                      "migrated",
                      "cattleMarketValue",
                      "froPresent",
                      "injuryType",
                      "medicalExpenses",
                      "violatedForestAct",
                      "cropType",
                      "cropExtent",
                      "mangoCoconutTrees",
                      "horticultureLossValue",
                      "isLandEncroached",
                      "caseBookedUnderAct",
                      "poachingReported",
                      "propertyCertifiedValue",
                      "certifiedValue",
                      "froRecommendedValue",
                    ].forEach((f) => setField(f, ""));
                  }}
                  style={styles.pickerText}
                >
                  <Picker.Item label="Select" value="" />
                  {Object.values(INCIDENT_TYPES).map((v) => (
                    <Picker.Item key={v} label={v} value={v} />
                  ))}
                </Picker>
              </View>
              {err("incidentType")}
            </Field>

            <Field label="Incident Location Type *">
              <View style={styles.pickerBox}>
                <Picker
                  selectedValue={formik.values.offenceLocationTypeId}
                  onValueChange={(v) => {
                    setField("offenceLocationTypeId", v);
                    if (v !== LOCATION_TYPES.OTHERS)
                      setField("otherIncidentLocation", "");
                  }}
                  style={styles.pickerText}
                >
                  <Picker.Item label="Select" value="" />
                  {isCropDamage(incidentType) ? (
                    <>
                      <Picker.Item
                        label="Agriculture Land"
                        value={LOCATION_TYPES.AGRICULTURE_LAND}
                      />
                      <Picker.Item
                        label="Others"
                        value={LOCATION_TYPES.OTHERS}
                      />
                    </>
                  ) : (
                    <>
                      <Picker.Item
                        label="Inside Reserved Forest"
                        value={LOCATION_TYPES.INSIDE_RF}
                      />
                      <Picker.Item
                        label="Outside Reserved Forest"
                        value={LOCATION_TYPES.OUTSIDE_RF}
                      />
                      <Picker.Item label="Inside Sanctuary" value="5" />
                      <Picker.Item label="Inside National Park" value="6" />
                      <Picker.Item
                        label="Others"
                        value={LOCATION_TYPES.OTHERS}
                      />
                    </>
                  )}
                </Picker>
              </View>
              {err("offenceLocationTypeId")}
            </Field>

            {formik.values.offenceLocationTypeId === LOCATION_TYPES.OTHERS && (
              <Field label="Other Incident Location *">
                <TextInput
                  style={styles.input}
                  value={formik.values.otherIncidentLocation}
                  onChangeText={(t) => setField("otherIncidentLocation", t)}
                  maxLength={150}
                />
                {err("otherIncidentLocation")}
              </Field>
            )}

            <DateField
              label="Incident Date *"
              value={formik.values.incidentDate}
              onPress={() => openDatePicker("incidentDate")}
              error={err("incidentDate")}
            />
            <TimeField
              label="Incident Time *"
              value={formik.values.incidentTime}
              onPress={() => openTimePicker("incidentTime")}
              error={err("incidentTime")}
            />
            <DateField
              label="Inspection Date *"
              value={formik.values.inspectionDate}
              onPress={() => openDatePicker("inspectionDate")}
              error={err("inspectionDate")}
            />
            <TimeField
              label="Inspection Time *"
              value={formik.values.inspectionTime}
              onPress={() => openTimePicker("inspectionTime")}
              error={err("inspectionTime")}
            />

            {showDatePicker && (
              <DateTimePicker
                value={
                  formik.values[showDatePicker]
                    ? new Date(`${formik.values[showDatePicker]}T00:00:00`)
                    : new Date()
                }
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                maximumDate={new Date()}
                onChange={(event, sel) => {
                  if (Platform.OS === "android") setShowDatePicker(null);
                  if (event.type === "set" && sel) {
                    const f = [
                      sel.getFullYear(),
                      String(sel.getMonth() + 1).padStart(2, "0"),
                      String(sel.getDate()).padStart(2, "0"),
                    ].join("-");
                    setField(showDatePicker, f);
                  }
                }}
              />
            )}
            {showTimePicker && (
              <DateTimePicker
                value={
                  formik.values[showTimePicker]
                    ? (() => {
                        const [h, m] = formik.values[showTimePicker].split(":");
                        const d = new Date();
                        d.setHours(Number(h), Number(m), 0, 0);
                        return d;
                      })()
                    : new Date()
                }
                mode="time"
                is24Hour
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(event, sel) => {
                  if (Platform.OS === "android") setShowTimePicker(null);
                  if (event.type === "set" && sel) {
                    const f = [
                      String(sel.getHours()).padStart(2, "0"),
                      String(sel.getMinutes()).padStart(2, "0"),
                    ].join(":");
                    setField(showTimePicker, f);
                  }
                }}
              />
            )}

            {isCattleKill(incidentType) && (
              <Field label="Whether Cattle is Migratory *">
                <RadioGroup name="migrated" options={YES_NO} formik={formik} />
                {err("migrated")}
              </Field>
            )}

            {isHumanDeath(incidentType) && (
              <Field label="Whether FRO Present at the Spot? *">
                <RadioGroup name="froPresent" options={YES_NO} formik={formik} />
                {err("froPresent")}
              </Field>
            )}

            {isHumanInjury(incidentType) && (
              <Field label="Injury Type *">
                <View style={styles.pickerBox}>
                  <Picker
                    selectedValue={formik.values.injuryType}
                    onValueChange={(v) => setField("injuryType", v)}
                    style={styles.pickerText}
                  >
                    <Picker.Item label="Select" value="" />
                    <Picker.Item label="Grievous Injury" value="Grievous" />
                    <Picker.Item label="Minor Injury" value="Minor" />
                  </Picker>
                </View>
                {err("injuryType")}
              </Field>
            )}

            {isHumanInjury(incidentType) && formik.values.injuryType && (
              <Field label="Medical Expenses / Treatment Cost (₹) *">
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={String(formik.values.medicalExpenses)}
                  onChangeText={(t) =>
                    setField("medicalExpenses", allowNumbersOnly(t))
                  }
                />
                {err("medicalExpenses")}
              </Field>
            )}

            {isHumanInjury(incidentType) &&
              (formik.values.injuryType === "Grievous" ||
                formik.values.injuryType === "Minor") && (
                <FileRow
                  label="Upload Medical Bills (PDF) *"
                  uri={formik.values.medicalBills}
                  onPick={() =>
                    ImageBucketRN(
                      formik,
                      "APFD/CAMPA/resolution-photos/",
                      "medicalBills",
                      20971520,
                      "pdf",
                      dispatch
                    )
                  }
                  onClear={() => setField("medicalBills", null)}
                />
              )}

            {isHumanInjury(incidentType) &&
              formik.values.injuryType === "Minor" && (
                <View style={styles.noteBox}>
                  <Text style={styles.noteText}>
                    {calculationNote ||
                      "Actual treatment OR ₹20,000, whichever lower"}
                  </Text>
                </View>
              )}

            {isHumanCase(incidentType) && (
              <>
                <Field label="Whether the person violated the Wild Life (Protection) Act, 1972? (If Yes → Not Eligible) *">
                  <RadioGroup
                    name="violatedForestAct"
                    options={YES_NO}
                    formik={formik}
                  />
                  {err("violatedForestAct")}
                </Field>
                <Field label="Is Death Caused By Wild Animal *">
                  <RadioGroup
                    name="deathByWildAnimal"
                    options={TRUE_FALSE}
                    formik={formik}
                  />
                  {err("deathByWildAnimal")}
                </Field>
              </>
            )}

            {isHumanDeath(incidentType) && (
              <Field label="Next Eligible Person for Compensation *">
                <TextInput
                  style={styles.input}
                  value={formik.values.nextOfKin}
                  onChangeText={(t) =>
                    setField("nextOfKin", allowCharsAndMaxSpaces(t))
                  }
                  maxLength={80}
                />
                {err("nextOfKin")}
              </Field>
            )}

            {isCropDamage(incidentType) && (
              <>
                <Field label="Crop Type *">
                  <View style={styles.pickerBox}>
                    <Picker
                      selectedValue={formik.values.cropType}
                      onValueChange={(v) => setField("cropType", v)}
                      style={styles.pickerText}
                    >
                      <Picker.Item label="Select" value="" />
                      {CROP_TYPES.map((c) => (
                        <Picker.Item
                          key={c.value}
                          label={c.label}
                          value={c.value}
                        />
                      ))}
                    </Picker>
                  </View>
                  {err("cropType")}
                </Field>

                {["PADDY", "SUGARCANE", "OTHER"].includes(
                  formik.values.cropType
                ) && (
                  <Field label="Extent of Damage (in Acres) *">
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      value={String(formik.values.cropExtent)}
                      onChangeText={(t) => setField("cropExtent", t)}
                    />
                    {err("cropExtent")}
                  </Field>
                )}

                {formik.values.cropType === "MANGO_COCONUT" && (
                  <Field label="Number of Trees Damaged *">
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      value={String(formik.values.mangoCoconutTrees)}
                      onChangeText={(t) =>
                        setField("mangoCoconutTrees", allowNumbersOnly(t))
                      }
                    />
                    {err("mangoCoconutTrees")}
                  </Field>
                )}

                {formik.values.cropType === "HORTICULTURE" && (
                  <Field label="Assessed Loss Value (₹) *">
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      value={String(formik.values.horticultureLossValue)}
                      onChangeText={(t) =>
                        setField("horticultureLossValue", allowNumbersOnly(t))
                      }
                    />
                    {err("horticultureLossValue")}
                  </Field>
                )}

                <Field label="Whether the land is encroached? (If Yes → No Compensation) *">
                  <RadioGroup
                    name="isLandEncroached"
                    options={YES_NO}
                    formik={formik}
                  />
                  {err("isLandEncroached")}
                </Field>

                <Field label="Whether any case is booked on the person under AP Forest Act / Wildlife Act? (If Yes → Not Eligible) *">
                  <RadioGroup
                    name="caseBookedUnderAct"
                    options={YES_NO}
                    formik={formik}
                  />
                  {err("caseBookedUnderAct")}
                </Field>

                <Field label="Whether poaching cases reported in last month? (If Yes → Not Eligible) *">
                  <RadioGroup
                    name="poachingReported"
                    options={YES_NO}
                    formik={formik}
                  />
                  {err("poachingReported")}
                </Field>
              </>
            )}

            {/* ===== Compensation summary ===== */}
            <SectionHeader icon="cash-outline" title="Compensation Summary" />
            {calculationNote ? (
              <View style={styles.noteBox}>
                <Text style={styles.noteText}>{calculationNote}</Text>
              </View>
            ) : null}
            <Field label={certifiedValueLabel + " *"}>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={String(formik.values.certifiedValue)}
                onChangeText={(t) => setField("certifiedValue", t)}
              />
              {err("certifiedValue")}
            </Field>
            <Field label={froRecommendedValueLabel + " *"}>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={String(formik.values.froRecommendedValue)}
                onChangeText={(t) => setField("froRecommendedValue", t)}
              />
              {err("froRecommendedValue")}
            </Field>

            {/* ===== Inspection officers ===== */}
            <SectionHeader icon="people-outline" title="Inspection Officers" />
            <FieldArray name="inspectionOfficers">
              {({ push, remove }) => (
                <View>
                  {formik.values.inspectionOfficers.map((_, idx) => (
                    <View key={idx} style={styles.subCard}>
                      <Field label={`Officer ${idx + 1} Name *`}>
                        <TextInput
                          style={styles.input}
                          value={
                            formik.values.inspectionOfficers[idx].officerName
                          }
                          onChangeText={(t) =>
                            setField(
                              `inspectionOfficers[${idx}].officerName`,
                              t
                            )
                          }
                        />
                        {err(`inspectionOfficers[${idx}].officerName`)}
                      </Field>
                      <Field label="Designation *">
                        <View style={styles.pickerBox}>
                          <Picker
                            selectedValue={
                              formik.values.inspectionOfficers[idx]
                                .officerDesignation
                            }
                            onValueChange={(v) =>
                              setField(
                                `inspectionOfficers[${idx}].officerDesignation`,
                                v
                              )
                            }
                            style={styles.pickerText}
                          >
                            <Picker.Item label="--Select--" value="" />
                            {OFFICER_DESIGNATIONS.map((d) => (
                              <Picker.Item
                                key={d.value}
                                label={d.label}
                                value={d.value}
                              />
                            ))}
                          </Picker>
                        </View>
                        {err(
                          `inspectionOfficers[${idx}].officerDesignation`
                        )}
                      </Field>
                      {formik.values.inspectionOfficers.length > 1 && (
                        <TouchableOpacity
                          style={styles.removeBtn}
                          onPress={() => remove(idx)}
                        >
                          <Ionicons name="trash" size={14} color="#fff" />
                          <Text style={styles.removeBtnText}>Remove</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() =>
                      push({ officerName: "", officerDesignation: "" })
                    }
                  >
                    <Ionicons name="add" size={14} color="#fff" />
                    <Text style={styles.addBtnText}>Add Officer</Text>
                  </TouchableOpacity>
                </View>
              )}
            </FieldArray>

            {/* ===== Inspection photos ===== */}
            <SectionHeader icon="camera-outline" title="Inspection Photos" />
            <FieldArray name="inspectionPhotos">
              {({ push, remove }) => (
                <View>
                  {formik.values.inspectionPhotos.map((p, idx) => (
                    <View key={idx} style={styles.subCard}>
                      <Text style={styles.subCardTitle}>Photo {idx + 1}</Text>
                      <FileRow
                        label="Photo *"
                        uri={p.photoUrl}
                        onPick={() =>
                          ImageBucketRN(
                            formik,
                            "APFD/CAMPA/resolution-photos/",
                            `inspectionPhotos[${idx}].photoUrl`,
                            20971520,
                            "image",
                            dispatch
                          )
                        }
                        onClear={() =>
                          setField(`inspectionPhotos[${idx}].photoUrl`, null)
                        }
                      />
                      {err(`inspectionPhotos[${idx}].photoUrl`)}
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.miniLabel}>Latitude</Text>
                          <TextInput
                            style={[styles.input, { backgroundColor: "#EEF2F7" }]}
                            value={p.photoLatitude}
                            editable={false}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.miniLabel}>Longitude</Text>
                          <TextInput
                            style={[styles.input, { backgroundColor: "#EEF2F7" }]}
                            value={p.photoLongitude}
                            editable={false}
                          />
                        </View>
                      </View>
                      {formik.values.inspectionPhotos.length > 1 && (
                        <TouchableOpacity
                          style={styles.removeBtn}
                          onPress={() => remove(idx)}
                        >
                          <Ionicons name="trash" size={14} color="#fff" />
                          <Text style={styles.removeBtnText}>Remove</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={async () => {
                      try {
                        const pos = await Location.getCurrentPositionAsync({});
                        push({
                          photoUrl: null,
                          photoLatitude: pos.coords.latitude.toFixed(8),
                          photoLongitude: pos.coords.longitude.toFixed(8),
                        });
                      } catch {
                        push({
                          photoUrl: null,
                          photoLatitude: "",
                          photoLongitude: "",
                        });
                      }
                    }}
                  >
                    <Ionicons name="add" size={14} color="#fff" />
                    <Text style={styles.addBtnText}>Add Photo</Text>
                  </TouchableOpacity>
                </View>
              )}
            </FieldArray>

            {/* ===== Documents ===== */}
            <SectionHeader icon="cloud-upload-outline" title="Reports & Certificates" />
            {documentConfig.map((doc) => (
              <FileRow
                key={doc.name}
                label={`${doc.label}${doc.required ? " *" : ""}`}
                uri={formik.values[doc.name]}
                onPick={() =>
                  ImageBucketRN(
                    formik,
                    "APFD/CAMPA/resolution-photos/",
                    doc.name,
                    20971520,
                    "all",
                    dispatch
                  )
                }
                onClear={() => setField(doc.name, null)}
              />
            ))}
            {documentConfig.map((doc) => (
              <View key={`err-${doc.name}`}>{err(doc.name)}</View>
            ))}

            {/* ===== Remarks ===== */}
            <SectionHeader icon="chatbubble-outline" title="FRO Remarks" />
            <Field label="Remarks / Observations *">
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                value={formik.values.froRemarksObservations}
                onChangeText={(t) => setField("froRemarksObservations", t)}
                maxLength={1000}
              />
              <Text style={styles.charCount}>
                {formik.values.froRemarksObservations.length}/1000
              </Text>
              {err("froRemarksObservations")}
            </Field>

            {/* ===== Submit ===== */}
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={formik.handleSubmit}
            >
              <Ionicons name="checkmark-circle" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>Submit Verification</Text>
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </ScrollView>
        </FormikProvider>
      </SafeAreaView>
    </Modal>
  );
}

/* ============================================================
   SMALL HELPERS / UI
   ============================================================ */
function SectionHeader({ icon, title }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderIcon}>
        <Ionicons name={icon} size={14} color="#fff" />
      </View>
      <Text style={styles.sectionHeaderText}>{title}</Text>
    </View>
  );
}

function Field({ label, children }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

function SummaryRow({ label, value }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryKey}>{label}</Text>
      <Text style={styles.summaryVal}>{value || "—"}</Text>
    </View>
  );
}

function DateField({ label, value, onPress, error }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity onPress={onPress} style={styles.input}>
        <Text style={{ color: value ? GREEN.text : GREEN.muted }}>
          {value || "YYYY-MM-DD"}
        </Text>
      </TouchableOpacity>
      {error}
    </View>
  );
}

function TimeField({ label, value, onPress, error }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity onPress={onPress} style={styles.input}>
        <Text style={{ color: value ? GREEN.text : GREEN.muted }}>
          {value || "HH:MM"}
        </Text>
      </TouchableOpacity>
      {error}
    </View>
  );
}

function FileRow({ label, uri, onPick, onClear }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fileRow}>
        <TouchableOpacity style={styles.fileBtn} onPress={onPick}>
          <Ionicons name="cloud-upload-outline" size={16} color="#fff" />
          <Text style={styles.fileBtnText}>
            {uri ? "Change File" : "Choose File"}
          </Text>
        </TouchableOpacity>
        {uri ? (
          <>
            {isImageUrl(uri) ? (
              <Image source={{ uri }} style={styles.filePreview} />
            ) : (
              <TouchableOpacity
                style={styles.fileIconBtn}
                onPress={() => Linking.openURL(uri)}
              >
                <Ionicons name="document-text" size={20} color={GREEN.leaf} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.removeBtnSmall} onPress={onClear}>
              <Ionicons name="trash" size={14} color="#fff" />
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </View>
  );
}

/* ============================================================
   STYLES
   ============================================================ */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: GREEN.page },
  headerWrap: {
    backgroundColor: GREEN.page,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
  },
  headerCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GREEN.deep,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
    elevation: 6,
  },
  headerIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: GREEN.leaf,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: GREEN.mid,
  },
  headerTextWrap: { flex: 1 },
  headerTitle: { color: "#fff", fontSize: 15, fontWeight: "900" },
  headerSub: { color: GREEN.mint, fontSize: 10, fontWeight: "600" },
  headerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: GREEN.mid,
    marginRight: 4,
  },

  body: { flex: 1, backgroundColor: GREEN.page },
  bodyContent: { padding: 14, paddingBottom: 40 },

  rowCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#E5EFE6",
    elevation: 2,
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  rowIndex: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.leaf,
    backgroundColor: GREEN.soft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  rowName: { fontSize: 14, fontWeight: "900", color: GREEN.text },
  rowSub: { fontSize: 11, color: GREEN.muted, marginTop: 1 },
  rowBadgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  actionRow: { flexDirection: "row", gap: 8 },
  smallBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 9,
    borderRadius: 10,
  },
  smallBtnText: { color: "#fff", fontSize: 12, fontWeight: "800" },

  modalHeaderBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: GREEN.deep,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  modalHeaderText: { color: "#fff", fontSize: 15, fontWeight: "900", flex: 1 },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginTop: 12,
    marginBottom: 12,
  },
  sectionHeaderIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeaderText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 13,
    letterSpacing: 0.3,
  },

  fieldLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.text,
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  input: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13,
    color: GREEN.text,
    backgroundColor: "#fff",
  },
  textArea: { minHeight: 90, textAlignVertical: "top" },
  errorText: {
    color: GREEN.danger,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "700",
  },
  charCount: {
    fontSize: 10,
    color: GREEN.muted,
    marginTop: 4,
    textAlign: "right",
  },
  miniLabel: {
    fontSize: 11,
    color: GREEN.muted,
    marginBottom: 3,
    fontWeight: "700",
  },

  pickerBox: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  pickerText: { fontSize: 13, color: GREEN.text },

  summaryCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#E5EFE6",
    marginBottom: 8,
  },
  summaryRow: {
    flexDirection: "row",
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F4F1",
  },
  summaryKey: {
    fontSize: 11,
    color: GREEN.muted,
    fontWeight: "800",
    width: 110,
  },
  summaryVal: { fontSize: 12, color: GREEN.text, flex: 1 },

  noteBox: {
    backgroundColor: "#E3F2FD",
    borderRadius: 10,
    padding: 10,
    borderLeftWidth: 4,
    borderLeftColor: GREEN.blue,
    marginBottom: 12,
  },
  noteText: { fontSize: 11, color: "#0D47A1", fontWeight: "600" },

  radioRow: { flexDirection: "row", flexWrap: "wrap", gap: 18 },
  radioItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: GREEN.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  radioCircleActive: { borderColor: GREEN.leaf },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: GREEN.leaf,
  },
  radioLabel: { fontSize: 13, color: GREEN.text, fontWeight: "600" },

  subCard: {
    backgroundColor: "#FAFFFB",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: GREEN.border,
    marginBottom: 10,
  },
  subCardTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: GREEN.text,
    marginBottom: 6,
  },

  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: GREEN.leaf,
    marginTop: 4,
    elevation: 2,
  },
  addBtnText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  removeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: GREEN.danger,
    marginTop: 8,
  },
  removeBtnText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  removeBtnSmall: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: GREEN.danger,
    alignItems: "center",
    justifyContent: "center",
  },

  fileRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  fileBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: GREEN.leaf,
  },
  fileBtnText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  filePreview: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: GREEN.border,
  },
  fileIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: GREEN.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },

  primaryBtn: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    paddingVertical: 15,
    borderRadius: 14,
    elevation: 5,
  },
  primaryBtnText: { color: "#fff", fontSize: 14, fontWeight: "900" },

  /* View details */
  sectionCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    marginBottom: 12,
    overflow: "hidden",
    elevation: 2,
    borderWidth: 1,
    borderColor: "#E5EFE6",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  fieldRow: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F4F1",
    paddingVertical: 8,
  },
  fieldKey: {
    fontSize: 10,
    color: GREEN.muted,
    fontWeight: "800",
    marginBottom: 3,
    letterSpacing: 0.3,
  },
  valueText: { fontSize: 13, color: GREEN.text },
  muted: { color: GREEN.muted, fontSize: 13 },
  linkText: {
    color: GREEN.blue,
    fontSize: 12,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  docImg: {
    width: 110,
    height: 80,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#DEE2E6",
    backgroundColor: "#F8F9FA",
  },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  photoTile: { alignItems: "center" },
  photoCoords: { fontSize: 9, color: GREEN.muted, maxWidth: 110 },
  subItem: {
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E5EFE6",
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
  },
  subItemHeader: {
    fontWeight: "800",
    fontSize: 11,
    color: GREEN.muted,
    marginBottom: 4,
  },
  subItemRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginBottom: 3,
    alignItems: "center",
  },
  subItemKey: { fontSize: 11, color: GREEN.muted, fontWeight: "700" },
  subItemName: { fontSize: 12, fontWeight: "800", color: GREEN.text },
  subItemSub: { fontSize: 10, color: GREEN.muted },
});