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
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FormikProvider, useFormik, FieldArray } from "formik";
import * as Yup from "yup";
import { useDispatch } from "react-redux";
import * as Location from "expo-location";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import moment from "moment";

import {
  commonAPICall,
  CONTEXT_HEADING,
  CREATEWILDANIMALDEPREDATIONINCIDENT,
  GET_IFSC_DETAILS,
  NEWMANDALS,
  NEWVILLAGES,
} from "../utils/utils";
import ImageBucketRN from "../utils/ImageBucketRN";
import { new_dist, GetMandalsNew, GetVillagesNew } from "../utils/CommonFunctions";
import { globalStyes } from "./GlobalStyles";

/* ================================================================
   THEME
   ================================================================ */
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

/* ================================================================
   STATIC OPTIONS
   ================================================================ */
const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const INCIDENT_TYPES = [
  { value: "1", label: "Cattle Kill" },
  { value: "2", label: "Crop Damage" },
  { value: "3", label: "Property Damage" },
  { value: "4", label: "Human Death" },
  { value: "5", label: "Human Injury" },
];

const WILD_ANIMALS = [
  { value: "1", label: "Elephant" },
  { value: "2", label: "Leopard" },
  { value: "3", label: "Sloth Bear" },
  { value: "4", label: "Deer" },
  { value: "5", label: "Tiger" },
  { value: "6", label: "Wild Pig" },
  { value: "7", label: "Others" },
];

const LOCATION_TYPES = [
  { value: "1", label: "Agricultural Field" },
  { value: "2", label: "Residential Area" },
  { value: "3", label: "Within the Forest" },
  { value: "4", label: "Revenue Area" },
  { value: "5", label: "Others" },
];

const CATTLE_TYPES = [
  { value: "1", label: "Cow" },
  { value: "2", label: "Buffalo" },
  { value: "3", label: "Goat" },
  { value: "4", label: "Sheep" },
  { value: "5", label: "Others" },
];

const CROP_TYPES = [
  { value: "1", label: "Paddy" },
  { value: "2", label: "Horticulture Crop" },
  { value: "3", label: "Sugarcane" },
  { value: "4", label: "Mango" },
  { value: "5", label: "Coconut Trees" },
  { value: "6", label: "Others" },
];

const LABELS = {
  applicantFullName: "Applicant Name",
  aadhaarNo: "Aadhaar No",
  parentSpouseName: "Parent/Spouse Name",
  gender: "Gender",
  primaryMobileNo: "Primary Mobile",
  district: "District",
  mandal: "Mandal",
  village: "Village",
  pinCode: "Pin Code",
  bankPassbookName: "Bank Passbook Name",
  accountNumber: "Account Number",
  bankName: "Bank Name",
  branchName: "Branch Name",
  ifscCode: "IFSC Code",
  incidentTypeId: "Incident Type",
  wildAnimalId: "Wild Animal",
  incidentLocationTypeId: "Location Type",
  otherWildAnimal: "Other Wild Animal",
  othersOffenceLocationType: "Other Incident Location",
  incidentDate: "Incident Date",
  incidentTime: "Incident Time",
  cattleTypeId: "Cattle Type",
  otherCattleType: "Other Cattle Type",
  noOfCattleKilled: "No. of Cattle",
  cropTypeId: "Crop Type",
  horticultureCropType: "Horticulture Crop",
  otherCropType: "Other Crop Type",
  incidentPhotos: "Incident Photos",
};

/* ================================================================
   HELPERS
   ================================================================ */
const allowNumbersOnly = (t) => t.replace(/[^0-9]/g, "");
const allowCharsAndMaxSpaces = (t) => t.replace(/[^a-zA-Z\s]/g, "");

/* ================================================================
   VALIDATION
   ================================================================ */
const validationSchema = Yup.object({
  applicantFullName: Yup.string().required("Required"),
  aadhaarNo: Yup.string().required("Required"),
  parentSpouseName: Yup.string().required("Required"),
  gender: Yup.string().required("Required"),
  primaryMobileNo: Yup.string().required("Required"),
  district: Yup.string().required("Required"),
  mandal: Yup.string().required("Required"),
  village: Yup.string().required("Required"),
  stateId: Yup.string().required("Required"),
  pinCode: Yup.string().required("Required"),
  bankPassbookName: Yup.string().required("Required"),
  accountNumber: Yup.string().required("Required"),
  bankName: Yup.string().required("Required"),
  branchName: Yup.string().required("Required"),
  ifscCode: Yup.string().required("Required"),
  incidentTypeId: Yup.string().required("Required"),
  wildAnimalId: Yup.string().required("Required"),
  incidentLocationTypeId: Yup.string().required("Required"),
  otherWildAnimal: Yup.string().when("wildAnimalId", {
    is: "7",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
  othersOffenceLocationType: Yup.string().when("incidentLocationTypeId", {
    is: "5",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
  incidentDate: Yup.string().required("Required"),
  incidentTime: Yup.string().required("Required"),
  incidentPhotos: Yup.array()
    .of(
      Yup.object({
        photoUrl: Yup.mixed().required("Required"),
      })
    )
    .required("Required"),
  cattleTypeId: Yup.string().when("incidentTypeId", {
    is: "1",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
  otherCattleType: Yup.string().when("cattleTypeId", {
    is: "5",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
  noOfCattleKilled: Yup.string().when("incidentTypeId", {
    is: "1",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
  cropTypeId: Yup.string().when("incidentTypeId", {
    is: "2",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
  horticultureCropType: Yup.string().when("cropTypeId", {
    is: "2",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
  otherCropType: Yup.string().when("cropTypeId", {
    is: "6",
    then: (s) => s.required("Required"),
    otherwise: (s) => s.notRequired(),
  }),
});

/* ================================================================
   MAIN SCREEN
   ================================================================ */
const FarmerRegistration = ({ navigation }) => {
  const dispatch = useDispatch();

  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);
  const [pageLoading, setPageLoading] = useState(false);
  const [currentLatitude, setCurrentLatitude] = useState("");
  const [currentLongitude, setCurrentLongitude] = useState("");
  const [openPicker, setOpenPicker] = useState(null);

  const [showIncidentDatePicker, setShowIncidentDatePicker] = useState(false);
  const [showIncidentTimePicker, setShowIncidentTimePicker] = useState(false);

  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const farmerFormik = useFormik({
    initialValues: {
      applicantFullName: "",
      aadhaarNo: "",
      parentSpouseName: "",
      gender: "",
      primaryMobileNo: "",
      secondaryMobileNo: "",
      district: "",
      mandal: "",
      village: "",
      stateId: "1",
      pinCode: "",
      bankPassbookName: "",
      accountNumber: "",
      bankName: "",
      branchName: "",
      ifscCode: "",
      aadhaarCopy: "",
      applicantPhoto: "",
      incidentTypeId: "",
      wildAnimalId: "",
      incidentLocationTypeId: "",
      otherWildAnimal: "",
      othersOffenceLocationType: "",
      incidentDate: "",
      incidentTime: "",
      incidentPhotos: [{ photoUrl: "", photoLatitude: "", photoLongitude: "" }],
      cattleTypeId: "",
      otherCattleType: "",
      noOfCattleKilled: "",
      otherCropType: "",
      horticultureCropType: "",
      cropTypeId: "",
    },
    validationSchema,
    onSubmit: () => {},
  });

  /* ---- Geolocation ---- */
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        setPageLoading(true);
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setCurrentLatitude(pos.coords.latitude.toFixed(8));
        setCurrentLongitude(pos.coords.longitude.toFixed(8));
      } finally {
        setPageLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!currentLatitude || !currentLongitude) return;
    const photos = farmerFormik.values.incidentPhotos || [];
    if (!photos.length) return;
    farmerFormik.setFieldValue(
      "incidentPhotos",
      photos.map((p) => ({
        ...p,
        photoLatitude: currentLatitude,
        photoLongitude: currentLongitude,
      }))
    );
  }, [currentLatitude, currentLongitude]);

  useEffect(() => {
    if (farmerFormik.values.incidentLocationTypeId !== "5")
      farmerFormik.setFieldValue("othersOffenceLocationType", "");
  }, [farmerFormik.values.incidentLocationTypeId]);

  useEffect(() => {
    if (farmerFormik.values.cattleTypeId !== "5")
      farmerFormik.setFieldValue("otherCattleType", "");
  }, [farmerFormik.values.cattleTypeId]);

  /* ---- IFSC lookup ---- */
  const getIfscDetails = async (code) => {
    if (code.length !== 11) return;
    try {
      const res = await commonAPICall(GET_IFSC_DETAILS + code, {}, "get",dispatch);
      const details =
        res?.RbiBankDetails?.[0] || res?.data?.RbiBankDetails?.[0];
      if (details) {
        farmerFormik.setFieldValue("bankName", details.bankname || "");
        farmerFormik.setFieldValue("branchName", details.branch_name || "");
      } else {
        Alert.alert("Not Found", "Invalid IFSC code.");
      }
    } catch {
      /* ignore */
    }
  };

  /* ---- District/Mandal/Village cascade ---- */
  const onDistrictChange = (value) => {
    farmerFormik.setFieldValue("district", value);
    farmerFormik.setFieldValue("mandal", "");
    farmerFormik.setFieldValue("village", "");
    setMandals([]);
    setVillages([]);
    if (value) GetMandalsNew(value, setMandals, dispatch);
  };
  const onMandalChange = (value) => {
    farmerFormik.setFieldValue("mandal", value);
    farmerFormik.setFieldValue("village", "");
    setVillages([]);
    if (value)
      GetVillagesNew(
        farmerFormik.values.district,
        value,
        setVillages,
        dispatch
      );
  };

  /* ---- Label helpers ---- */
  const labelOf = (arr, val) => {
    const f = arr.find((o) => String(o.value) === String(val));
    return f ? f.label : null;
  };
  const labelFromKey = (key, arr, val) => {
    const item = arr.find((o) => String(o[key]) === String(val));
    return item?.label || item?.name || "";
  };
  const districtLabel = () =>
    new_dist.find((d) => String(d.dist_code) === farmerFormik.values.district)
      ?.dist_name || "Select District";
  const mandalLabel = () =>
    mandals.find((m) => String(m.mandal_code) === farmerFormik.values.mandal)
      ?.mandal_name || "Select Mandal";
  const villageLabel = () =>
    villages.find((v) => String(v.village_code) === farmerFormik.values.village)
      ?.village_name || "Select Village";

  /* ---- Picker source ---- */
  const pickerConfig = () => {
    switch (openPicker) {
      case "gender":
        return {
          title: "Select Gender",
          options: GENDER_OPTIONS,
          current: farmerFormik.values.gender,
          onSelect: (v) => farmerFormik.setFieldValue("gender", v),
        };
      case "incidentType":
        return {
          title: "Select Incident Type",
          options: INCIDENT_TYPES,
          current: farmerFormik.values.incidentTypeId,
          onSelect: (v) => farmerFormik.setFieldValue("incidentTypeId", v),
        };
      case "wildAnimal":
        return {
          title: "Select Wild Animal",
          options: WILD_ANIMALS,
          current: farmerFormik.values.wildAnimalId,
          onSelect: (v) => farmerFormik.setFieldValue("wildAnimalId", v),
        };
      case "locationType":
        return {
          title: "Select Location Type",
          options: LOCATION_TYPES,
          current: farmerFormik.values.incidentLocationTypeId,
          onSelect: (v) =>
            farmerFormik.setFieldValue("incidentLocationTypeId", v),
        };
      case "cattleType":
        return {
          title: "Select Cattle Type",
          options: CATTLE_TYPES,
          current: farmerFormik.values.cattleTypeId,
          onSelect: (v) => farmerFormik.setFieldValue("cattleTypeId", v),
        };
      case "cropType":
        return {
          title: "Select Crop Type",
          options: CROP_TYPES,
          current: farmerFormik.values.cropTypeId,
          onSelect: (v) => farmerFormik.setFieldValue("cropTypeId", v),
        };
      default:
        return { title: "", options: [], current: "", onSelect: () => {} };
    }
  };

  /* ---- Submit ---- */
  const handleSubmit = async () => {
    const errors = await farmerFormik.validateForm();
    if (Object.keys(errors).length > 0) {
      const list = Object.keys(errors).map((k) => ({
        field: k,
        message: String(errors[k]),
      }));
      setValidationErrors(list);
      setShowValidationModal(true);
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await commonAPICall(
        CREATEWILDANIMALDEPREDATIONINCIDENT,
        farmerFormik.values,
        "post",
        dispatch
      );
      if (res?.status === 200) {
        farmerFormik.resetForm();
        Alert.alert("Success", "Incident submitted successfully.");
      } else {
        Alert.alert("Failed", "Submission failed. Please try again.");
      }
    } catch {
      Alert.alert("Error", "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ---- Field error helper ---- */
  const err = (name) =>
    farmerFormik.touched[name] && farmerFormik.errors[name] ? (
      <Text style={styles.errorText}>
        {String(farmerFormik.errors[name])}
      </Text>
    ) : null;

  /* ================================================================
     RENDER
     ================================================================ */
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* ---- Header card ---- */}
      <View style={styles.headerWrap}>
        <View style={styles.headerCard}>
          <TouchableOpacity
            style={styles.headerIconBadge}
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.85}
          >
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
             Human Wildlife Compensation
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {CONTEXT_HEADING}
            </Text>
          </View>
          <View style={styles.headerDot} />
        </View>
      </View>

      <FormikProvider value={farmerFormik}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* ========== Applicant ========== */}
            <SectionHeader icon="person-outline" title="Applicant Details" />

            <Field label="Applicant Full Name *">
              <TextInput
                style={styles.input}
                value={farmerFormik.values.applicantFullName}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue(
                    "applicantFullName",
                    allowCharsAndMaxSpaces(t)
                  )
                }
                maxLength={50}
              />
              {err("applicantFullName")}
            </Field>

            <Field label="Aadhaar Number *">
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                maxLength={12}
                value={farmerFormik.values.aadhaarNo}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue("aadhaarNo", allowNumbersOnly(t))
                }
              />
              {err("aadhaarNo")}
            </Field>

            <Field label="Parent / Spouse Name *">
              <TextInput
                style={styles.input}
                maxLength={50}
                value={farmerFormik.values.parentSpouseName}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue(
                    "parentSpouseName",
                    allowCharsAndMaxSpaces(t)
                  )
                }
              />
              {err("parentSpouseName")}
            </Field>

            <Field label="Gender *">
              <SelectRow
                value={labelOf(GENDER_OPTIONS, farmerFormik.values.gender) || "Select Gender"}
                onPress={() => setOpenPicker("gender")}
              />
              {err("gender")}
            </Field>

            {/* ========== Contact ========== */}
            <SectionHeader icon="call-outline" title="Contact Details" />

            <Field label="Primary Mobile *">
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                maxLength={10}
                value={farmerFormik.values.primaryMobileNo}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue(
                    "primaryMobileNo",
                    allowNumbersOnly(t)
                  )
                }
              />
              {err("primaryMobileNo")}
            </Field>

            <Field label="Secondary Mobile">
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                maxLength={10}
                value={farmerFormik.values.secondaryMobileNo}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue(
                    "secondaryMobileNo",
                    allowNumbersOnly(t)
                  )
                }
              />
            </Field>

            {/* ========== Location ========== */}
            <SectionHeader icon="location-outline" title="Location Details" />

            <Field label="State *">
              <TextInput
                style={[styles.input, styles.readOnly]}
                value="Andhra Pradesh"
                editable={false}
              />
            </Field>

            <Field label="District *">
              <View style={globalStyes.selectBox}>
                <Picker
                  selectedValue={farmerFormik.values.district}
                  onValueChange={onDistrictChange}
                  style={globalStyes.pickerText}
                >
                  <Picker.Item label="Select District" value="" />
                  {new_dist.map((d) => (
                    <Picker.Item
                      key={d.dist_code}
                      label={d.dist_name}
                      value={String(d.dist_code)}
                    />
                  ))}
                </Picker>
              </View>
              {err("district")}
            </Field>

            <Field label="Mandal *">
              <View style={globalStyes.selectBox}>
                <Picker
                  selectedValue={farmerFormik.values.mandal}
                  onValueChange={onMandalChange}
                  style={globalStyes.pickerText}
                  enabled={mandals.length > 0}
                >
                  <Picker.Item label="Select Mandal" value="" />
                  {mandals.map((m, i) => (
                    <Picker.Item
                      key={`${m.mandal_code}-${i}`}
                      label={m.mandal_name}
                      value={String(m.mandal_code)}
                    />
                  ))}
                </Picker>
              </View>
              {err("mandal")}
            </Field>

            <Field label="Village *">
              <View style={globalStyes.selectBox}>
                <Picker
                  selectedValue={farmerFormik.values.village}
                  onValueChange={(v) =>
                    farmerFormik.setFieldValue("village", v)
                  }
                  style={globalStyes.pickerText}
                  enabled={villages.length > 0}
                >
                  <Picker.Item label="Select Village" value="" />
                  {villages.map((v, i) => (
                    <Picker.Item
                      key={`${v.village_code}-${i}`}
                      label={v.village_name}
                      value={String(v.village_code)}
                    />
                  ))}
                </Picker>
              </View>
              {err("village")}
            </Field>

            <Field label="Pin Code *">
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                maxLength={6}
                value={farmerFormik.values.pinCode}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue("pinCode", allowNumbersOnly(t))
                }
              />
              {err("pinCode")}
            </Field>

            {/* ========== Bank ========== */}
            <SectionHeader icon="card-outline" title="Bank Details" />

            <Field label="Name as per Bank Account *">
              <TextInput
                style={styles.input}
                maxLength={60}
                value={farmerFormik.values.bankPassbookName}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue(
                    "bankPassbookName",
                    allowCharsAndMaxSpaces(t)
                  )
                }
              />
              {err("bankPassbookName")}
            </Field>

            <Field label="Account Number *">
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                maxLength={20}
                value={farmerFormik.values.accountNumber}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue(
                    "accountNumber",
                    allowNumbersOnly(t)
                  )
                }
              />
              {err("accountNumber")}
            </Field>

            <Field label="IFSC Code *">
              <TextInput
                style={styles.input}
                autoCapitalize="characters"
                maxLength={11}
                value={farmerFormik.values.ifscCode}
                onChangeText={(t) => {
                  const v = t.toUpperCase();
                  farmerFormik.setFieldValue("ifscCode", v);
                  if (v.length === 11) getIfscDetails(v);
                }}
              />
              {err("ifscCode")}
            </Field>

            <Field label="Bank Name *">
              <TextInput
                style={styles.input}
                maxLength={60}
                value={farmerFormik.values.bankName}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue("bankName", t)
                }
              />
              {err("bankName")}
            </Field>

            <Field label="Branch Name *">
              <TextInput
                style={styles.input}
                maxLength={60}
                value={farmerFormik.values.branchName}
                onChangeText={(t) =>
                  farmerFormik.setFieldValue("branchName", t)
                }
              />
              {err("branchName")}
            </Field>

            {/* ========== Upload Documents ========== */}
            <SectionHeader icon="cloud-upload-outline" title="Upload Documents" />

            <FileRow
              label="Aadhaar Copy"
              uri={farmerFormik.values.aadhaarCopy}
              onPick={() =>
                ImageBucketRN(
                  farmerFormik,
                  "APFD/CAMPA/resolution-photos/",
                  "aadhaarCopy",
                  20971520,
                  "all",
                  dispatch
                )
              }
              onClear={() => farmerFormik.setFieldValue("aadhaarCopy", "")}
            />

            <FileRow
              label="Applicant Photo"
              uri={farmerFormik.values.applicantPhoto}
              onPick={() =>
                ImageBucketRN(
                  farmerFormik,
                  "APFD/CAMPA/resolution-photos/",
                  "applicantPhoto",
                  20971520,
                  "image",
                  dispatch
                )
              }
              onClear={() => farmerFormik.setFieldValue("applicantPhoto", "")}
            />

            {/* ========== Incident Details ========== */}
            <SectionHeader icon="information-circle-outline" title="Incident Details" />

            <Field label="Incident Type *">
              <SelectRow
                value={
                  labelOf(INCIDENT_TYPES, farmerFormik.values.incidentTypeId) ||
                  "Select Incident Type"
                }
                onPress={() => setOpenPicker("incidentType")}
              />
              {err("incidentTypeId")}
            </Field>

            <Field label="Wild Animal *">
              <SelectRow
                value={
                  labelOf(WILD_ANIMALS, farmerFormik.values.wildAnimalId) ||
                  "Select Wild Animal"
                }
                onPress={() => setOpenPicker("wildAnimal")}
              />
              {err("wildAnimalId")}
            </Field>

            {farmerFormik.values.wildAnimalId === "7" && (
              <Field label="Other Wild Animal *">
                <TextInput
                  style={styles.input}
                  value={farmerFormik.values.otherWildAnimal}
                  onChangeText={(t) =>
                    farmerFormik.setFieldValue("otherWildAnimal", t)
                  }
                  maxLength={100}
                />
                {err("otherWildAnimal")}
              </Field>
            )}

            <Field label="Incident Location Type *">
              <SelectRow
                value={
                  labelOf(
                    LOCATION_TYPES,
                    farmerFormik.values.incidentLocationTypeId
                  ) || "Select Location Type"
                }
                onPress={() => setOpenPicker("locationType")}
              />
              {err("incidentLocationTypeId")}
            </Field>

            {farmerFormik.values.incidentLocationTypeId === "5" && (
              <Field label="Other Incident Location *">
                <TextInput
                  style={styles.input}
                  value={farmerFormik.values.othersOffenceLocationType}
                  onChangeText={(t) =>
                    farmerFormik.setFieldValue("othersOffenceLocationType", t)
                  }
                  maxLength={100}
                />
                {err("othersOffenceLocationType")}
              </Field>
            )}

            {/* Incident Date */}
            <Field label="Incident Date * (YYYY-MM-DD)">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowIncidentDatePicker(true)}
              >
                <TextInput
                  style={styles.input}
                  value={farmerFormik.values.incidentDate}
                  placeholder="YYYY-MM-DD"
                  editable={false}
                  pointerEvents="none"
                />
              </TouchableOpacity>
              {showIncidentDatePicker && (
                <DateTimePicker
                  value={
                    farmerFormik.values.incidentDate
                      ? new Date(`${farmerFormik.values.incidentDate}T00:00:00`)
                      : new Date()
                  }
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  maximumDate={new Date()}
                  onChange={(event, sel) => {
                    if (Platform.OS === "android")
                      setShowIncidentDatePicker(false);
                    if (event.type === "set" && sel) {
                      const f = [
                        sel.getFullYear(),
                        String(sel.getMonth() + 1).padStart(2, "0"),
                        String(sel.getDate()).padStart(2, "0"),
                      ].join("-");
                      farmerFormik.setFieldValue("incidentDate", f);
                    }
                  }}
                />
              )}
              {err("incidentDate")}
            </Field>

            {/* Incident Time */}
            <Field label="Incident Time * (HH:MM 24h)">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowIncidentTimePicker(true)}
              >
                <TextInput
                  style={styles.input}
                  value={farmerFormik.values.incidentTime}
                  placeholder="HH:MM"
                  editable={false}
                  pointerEvents="none"
                />
              </TouchableOpacity>
              {showIncidentTimePicker && (
                <DateTimePicker
                  value={
                    farmerFormik.values.incidentTime
                      ? (() => {
                          const [h, m] =
                            farmerFormik.values.incidentTime.split(":");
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
                    if (Platform.OS === "android")
                      setShowIncidentTimePicker(false);
                    if (event.type === "set" && sel) {
                      const f = [
                        String(sel.getHours()).padStart(2, "0"),
                        String(sel.getMinutes()).padStart(2, "0"),
                      ].join(":");
                      farmerFormik.setFieldValue("incidentTime", f);
                    }
                  }}
                />
              )}
              {err("incidentTime")}
            </Field>

            {farmerFormik.values.incidentTypeId === "1" && (
              <>
                <Field label="Cattle Type *">
                  <SelectRow
                    value={
                      labelOf(
                        CATTLE_TYPES,
                        farmerFormik.values.cattleTypeId
                      ) || "Select Cattle Type"
                    }
                    onPress={() => setOpenPicker("cattleType")}
                  />
                  {err("cattleTypeId")}
                </Field>

                {farmerFormik.values.cattleTypeId === "5" && (
                  <Field label="Other Cattle Type *">
                    <TextInput
                      style={styles.input}
                      maxLength={100}
                      value={farmerFormik.values.otherCattleType}
                      onChangeText={(t) =>
                        farmerFormik.setFieldValue("otherCattleType", t)
                      }
                    />
                    {err("otherCattleType")}
                  </Field>
                )}

                <Field label="No. of Cattle Killed *">
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={farmerFormik.values.noOfCattleKilled}
                    onChangeText={(t) =>
                      farmerFormik.setFieldValue("noOfCattleKilled", t)
                    }
                  />
                  {err("noOfCattleKilled")}
                </Field>
              </>
            )}

            {farmerFormik.values.incidentTypeId === "2" && (
              <>
                <Field label="Crop Type *">
                  <SelectRow
                    value={
                      labelOf(CROP_TYPES, farmerFormik.values.cropTypeId) ||
                      "Select Crop Type"
                    }
                    onPress={() => setOpenPicker("cropType")}
                  />
                  {err("cropTypeId")}
                </Field>

                {farmerFormik.values.cropTypeId === "2" && (
                  <Field label="Horticulture Crop Type *">
                    <TextInput
                      style={styles.input}
                      value={farmerFormik.values.horticultureCropType}
                      onChangeText={(t) =>
                        farmerFormik.setFieldValue("horticultureCropType", t)
                      }
                    />
                    {err("horticultureCropType")}
                  </Field>
                )}

                {farmerFormik.values.cropTypeId === "6" && (
                  <Field label="Other Crop Type *">
                    <TextInput
                      style={styles.input}
                      value={farmerFormik.values.otherCropType}
                      onChangeText={(t) =>
                        farmerFormik.setFieldValue("otherCropType", t)
                      }
                    />
                    {err("otherCropType")}
                  </Field>
                )}
              </>
            )}

            {/* ========== Incident Photos ========== */}
            <SectionHeader icon="camera-outline" title="Incident Photos" />

            <FieldArray name="incidentPhotos">
              {({ remove, push }) => (
                <View>
                  {farmerFormik.values.incidentPhotos.map((photo, index) => (
                    <View key={index} style={styles.photoRow}>
                      <TouchableOpacity
                        style={styles.photoBtn}
                        onPress={() =>
                          ImageBucketRN(
                            farmerFormik,
                            "APFD/CAMPA/resolution-photos/",
                            `incidentPhotos[${index}].photoUrl`,
                            20971520,
                            "image",
                            dispatch
                          )
                        }
                      >
                        <Ionicons name="image-outline" size={18} color="#fff" />
                        <Text style={styles.photoBtnText}>
                          {photo.photoUrl
                            ? `Change Photo ${index + 1}`
                            : `Pick Photo ${index + 1}`}
                        </Text>
                      </TouchableOpacity>
                      {photo.photoUrl ? (
                        <Image
                          source={{ uri: photo.photoUrl }}
                          style={styles.photoPreview}
                        />
                      ) : null}
                      {index !== 0 && (
                        <TouchableOpacity
                          style={styles.removeBtn}
                          onPress={() => remove(index)}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color="#fff"
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() =>
                      push({
                        photoUrl: "",
                        photoLatitude: currentLatitude || "",
                        photoLongitude: currentLongitude || "",
                      })
                    }
                  >
                    <Ionicons name="add" size={16} color="#fff" />
                    <Text style={styles.addBtnText}>Add Photo</Text>
                  </TouchableOpacity>
                </View>
              )}
            </FieldArray>

            {/* ========== Submit ========== */}
            <TouchableOpacity
              style={[styles.submitBtn, isSubmitting && { opacity: 0.6 }]}
              disabled={isSubmitting}
              onPress={handleSubmit}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="send-outline" size={18} color="#fff" />
                  <Text style={styles.submitBtnText}>Submit Registration</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </FormikProvider>

      {/* ========== Picker Bottom-Sheet ========== */}
      {(() => {
        const cfg = pickerConfig();
        return (
          <Modal
            visible={!!openPicker}
            animationType="slide"
            transparent
            onRequestClose={() => setOpenPicker(null)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.pickerCard}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{cfg.title}</Text>
                  <TouchableOpacity onPress={() => setOpenPicker(null)}>
                    <Ionicons name="close" size={22} color={GREEN.text} />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 420 }}>
                  {cfg.options.map((opt) => {
                    const active = String(cfg.current) === String(opt.value);
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        style={[
                          styles.pickerRow,
                          active && styles.pickerRowActive,
                        ]}
                        onPress={() => {
                          cfg.onSelect(opt.value);
                          setOpenPicker(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.pickerRowText,
                            active && styles.pickerRowTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        {active && (
                          <Ionicons
                            name="checkmark-circle"
                            size={18}
                            color={GREEN.leaf}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          </Modal>
        );
      })()}

      {/* ========== Validation Modal ========== */}
      <Modal
        visible={showValidationModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowValidationModal(false)}
      >
        <View style={styles.validationOverlay}>
          <View style={styles.validationCard}>
            <View style={styles.validationHeader}>
              <Ionicons name="alert-circle" size={20} color={GREEN.warning} />
              <Text style={styles.modalTitle}>Please fix the below fields</Text>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {validationErrors.map((e, i) => (
                <View key={i} style={styles.validationRow}>
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={GREEN.danger}
                  />
                  <Text style={styles.validationText}>
                    <Text style={{ fontWeight: "800" }}>
                      {LABELS[e.field] || e.field}:{" "}
                    </Text>
                    {e.message}
                  </Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => setShowValidationModal(false)}
            >
              <Text style={styles.modalPrimaryBtnText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default FarmerRegistration;

/* ================================================================
   SUBCOMPONENTS
   ================================================================ */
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

function SelectRow({ value, onPress }) {
  return (
    <TouchableOpacity style={styles.selectRow} onPress={onPress}>
      <Text style={styles.selectRowText}>{value}</Text>
      <Ionicons name="chevron-down" size={18} color={GREEN.muted} />
    </TouchableOpacity>
  );
}

function FileRow({ label, uri, onPick, onClear }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.photoRow}>
        <TouchableOpacity style={styles.photoBtn} onPress={onPick}>
          <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
          <Text style={styles.photoBtnText}>
            {uri ? "Change File" : "Choose File"}
          </Text>
        </TouchableOpacity>
        {uri ? (
          <>
            <Image source={{ uri }} style={styles.photoPreview} />
            <TouchableOpacity style={styles.removeBtn} onPress={onClear}>
              <Ionicons name="trash-outline" size={16} color="#fff" />
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </View>
  );
}

/* ================================================================
   STYLES (mirrors IncidentReporting)
   ================================================================ */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: GREEN.page },

  /* Header */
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
    shadowColor: GREEN.ink,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
    gap: 10,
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
  headerTextWrap: { flex: 1, justifyContent: "center" },
  headerTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  headerSub: {
    color: GREEN.mint,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1,
    letterSpacing: 0.2,
  },
  headerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: GREEN.mid,
    marginRight: 4,
  },

  /* Body */
  body: { flex: 1, backgroundColor: GREEN.page },
  bodyContent: { padding: 14, paddingBottom: 40 },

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
    shadowColor: GREEN.ink,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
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
  readOnly: { backgroundColor: "#EEF2F7" },
  errorText: {
    color: GREEN.danger,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "700",
  },

  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#fff",
  },
  selectRowText: { fontSize: 13, color: GREEN.text, flex: 1 },

  photoRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
    alignItems: "center",
  },
  photoBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: GREEN.leaf,
    paddingVertical: 12,
    borderRadius: 12,
    elevation: 2,
  },
  photoBtnText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  photoPreview: {
    width: 52,
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: GREEN.border,
  },
  removeBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: GREEN.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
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

  submitBtn: {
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
  submitBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.3,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  validationOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  pickerCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
    maxHeight: "80%",
    elevation: 10,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: GREEN.text,
    letterSpacing: 0.3,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2F7",
  },
  pickerRowActive: { backgroundColor: GREEN.soft, borderRadius: 10 },
  pickerRowText: { fontSize: 13, color: GREEN.text, fontWeight: "600" },
  pickerRowTextActive: { color: GREEN.leaf, fontWeight: "800" },

  validationCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 18,
    width: SCREEN_W - 40,
    elevation: 8,
  },
  validationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  validationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FDECEA",
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  validationText: { flex: 1, fontSize: 12, color: GREEN.text },

  modalPrimaryBtn: {
    backgroundColor: GREEN.leaf,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
    elevation: 3,
  },
  modalPrimaryBtnText: { color: "#fff", fontWeight: "900", fontSize: 13 },
});