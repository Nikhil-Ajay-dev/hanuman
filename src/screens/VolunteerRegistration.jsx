import React, { useEffect, useState, useRef } from "react";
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
  Platform,
  KeyboardAvoidingView,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FormikProvider, useFormik } from "formik";
import * as Yup from "yup";
import { useDispatch } from "react-redux";
import * as ImagePicker from "expo-image-picker";
import { Picker } from "@react-native-picker/picker";
import {
  commonAPICall,
  CONTEXT_HEADING,
  CREATEVOLUNTEER,
  VOLUNTEEROTP,
  VOLUNTEEROTPVERIFY,
} from "../utils/utils";
import {
  GetMandals,
  GetMandalsNew,
  GetVillagesNew,
  new_dist,
} from "../utils/CommonFunctions";
import DateTimePicker from "@react-native-community/datetimepicker";
import ImageBucketRN from "../utils/ImageBucketRN";
/* ---------- Theme ---------- */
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
};

const { width: SCREEN_W } = Dimensions.get("window");

/* ---------- Helpers ---------- */
const validateAadhaar = (aadhaar) => {
  if (!aadhaar) return false;
  const digits = String(aadhaar).replace(/\D/g, "");
  return digits.length === 12;
};

// Normalises whatever shape the mandal/village API returns into {value, label}.
// Adjust the keys here if your API uses different field names.
const toOption = (item) => {
  if (item === null || item === undefined) return { value: "", label: "" };
  if (typeof item !== "object") {
    return { value: String(item), label: String(item) };
  }
  return {
    value: String(
      item.id ?? item.value ?? item.mandalId ?? item.villageId ?? item.code ?? ""
    ),
    label: String(
      item.name ??
        item.label ??
        item.mandalName ??
        item.villageName ??
        item.id ??
        ""
    ),
  };
};

/* ==========================================================
   MAIN SCREEN
   ========================================================== */
function VolunteerRegistration({ navigation }) {
  const dispatch = useDispatch();

  const [showFieldDuty, setShowFieldDuty] = useState(false);
  const [showActivities, setShowActivities] = useState(false);
  const [activityOptions, setActivityOptions] = useState([]);

  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpValues, setOtpValues] = useState(["", "", "", "", "", ""]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);

  const otpInputRefs = useRef([]);
const [showDatePicker, setShowDatePicker] = useState(false);
  /* ---------- Static option lists ---------- */
  const fieldActivities = [
    { value: "1", label: "Crowd Control" },
    { value: "2", label: "Rescue Operations" },
    { value: "3", label: "Snake Rescue" },
    { value: "4", label: "Search Operations" },
    { value: "5", label: "General Patrolling" },
    { value: "6", label: "Monkey Menace" },
  ];

  const supportActivities = [
    { value: "7", label: "Early Warnings" },
    { value: "8", label: "Awareness Campaigns" },
    { value: "9", label: "Capacity Building" },
    { value: "10", label: "Community Coordination" },
    { value: "11", label: "Documentation / Reporting Support" },
  ];

  const allActivities = [
    ...fieldActivities,
    ...supportActivities,
    { value: "12", label: "Others" },
  ];

  /* ---------- Validation ---------- */
  const validationSchema = Yup.object().shape({
    volunteerName: Yup.string().required("Required"),
    gender: Yup.string().required("Required"),
    mobileNo: Yup.string().required("Required"),
    dateOfBirth: Yup.string().required("Required"),
    aadhaar: Yup.string()
      .required("Required")
      .test("valid-aadhaar", "Enter a valid Aadhaar number", (a) =>
        validateAadhaar(a)
      ),
    district: Yup.string().required("Required"),
    mandal: Yup.string().required("Required"),
    village: Yup.string().required("Required"),
    surveyOrHouseNo: Yup.string().required("Required"),
    pinCode: Yup.string().required("Required"),

    fieldDuty: Yup.string().test(
      "fieldDuty-required",
      "Please select Field Duty status",
      function (value) {
        const { parent } = this;
        if (parent.physicalFitness === "true") {
          return !!value && ["true", "false"].includes(value);
        }
        return true;
      }
    ),

    volunteerPhoto: Yup.string().required("Required"),
    landmark: Yup.string().required("Required"),

    priorExperience: Yup.array()
      .min(1, "Please select at least one option")
      .required("Required"),

    backgroundConsent: Yup.boolean()
      .oneOf([true], "You must agree to background verification")
      .required("Required"),

    physicalFitness: Yup.string()
      .required("Please select physical fitness status")
      .oneOf(["true", "false"], "Invalid selection"),

    volunteerInvolvement: Yup.array().test(
      "volunteerInvolvement-required",
      "Please select at least one activity",
      function (value) {
        const { parent } = this;
        if (parent.physicalFitness === "true" && parent.fieldDuty) {
          return Array.isArray(value) && value.length > 0;
        }
        return true;
      }
    ),

    otherVolunteerInvolvement: Yup.string().when("volunteerInvolvement", {
      is: (val) => Array.isArray(val) && val.includes("12"),
      then: (schema) => schema.required("Please specify others"),
      otherwise: (schema) => schema.notRequired(),
    }),
  });

  const formik = useFormik({
    initialValues: {
      mobileNo: "",
      volunteerName: "",
      gender: "",
      dateOfBirth: "",
      aadhaar: "",
      district: "",
      mandal: "",
      village: "",
      surveyOrHouseNo: "",
      pinCode: "",
      landmark: "",
      priorExperience: [],
      volunteerInvolvement: [],
      otherVolunteerInvolvement: "",
      physicalFitness: "",
      fieldDuty: "",
      backgroundConsent: false,
      volunteerPhoto: "",
    },
    validationSchema,
    onSubmit: () => {
      /* Submit handled by Get OTP button */
    },
  });

  /* ---------- District → Mandal → Village cascade ---------- */
  const onDistrictChange = (value) => {
    formik.setFieldValue("district", value);
    formik.setFieldValue("mandal", "");
    formik.setFieldValue("village", "");
    setMandals([]);
    setVillages([]);
    if (value) GetMandalsNew(value, setMandals, dispatch);
  };
  const onMandalChange = (value) => {
    formik.setFieldValue("mandal", value);
    formik.setFieldValue("village", "");
    setVillages([]);
    if (value) GetVillagesNew(formik.values.district,value, setVillages, dispatch);
  };

  /* ---------- Validation + OTP flow ---------- */
  const handleGetOtp = async () => {
    // Mark every field touched so inline errors show up as well
    formik.setTouched(
      Object.keys(formik.values).reduce(
        (acc, k) => ({ ...acc, [k]: true }),
        {}
      ),
      false
    );

    const errors = await formik.validateForm();
    const errorsArray = [];

    const LABELS = {
      volunteerName: "Volunteer Name",
      mobileNo: "Mobile Number",
      gender: "Gender",
      dateOfBirth: "Date of Birth",
      aadhaar: "Aadhaar Number",
      district: "District",
      mandal: "Mandal",
      village: "Village",
      surveyOrHouseNo: "Survey / House No",
      pinCode: "Pin Code",
      landmark: "Landmark",
      priorExperience: "Prior Experience",
      backgroundConsent: "Background Verification Consent",
      physicalFitness: "Physical Fitness Status",
      fieldDuty: "Field Duty Preference",
      volunteerInvolvement: "Activity of Interest",
      otherVolunteerInvolvement: "Other Activity",
      volunteerPhoto: "Volunteer Photograph",
    };

    Object.keys(errors).forEach((key) => {
      if (errors[key]) {
        errorsArray.push({
          field: LABELS[key] || key,
          message: String(errors[key]),
        });
      }
    });

    /* Additional conditional checks (safety net) */
    const addIfMissing = (field, message) => {
      if (!errorsArray.some((e) => e.field === field)) {
        errorsArray.push({ field, message });
      }
    };

    if (formik.values.physicalFitness === "true" && !formik.values.fieldDuty) {
      addIfMissing("Field Duty Preference", "Please select Field Duty status");
    }
    if (
      formik.values.physicalFitness === "true" &&
      formik.values.fieldDuty &&
      formik.values.volunteerInvolvement.length === 0
    ) {
      addIfMissing("Activity of Interest", "Please select at least one activity");
    }
    if (
      formik.values.volunteerInvolvement.includes("12") &&
      !formik.values.otherVolunteerInvolvement
    ) {
      addIfMissing("Other Activity", "Please specify other activity");
    }
    if (!formik.values.volunteerPhoto) {
      addIfMissing("Volunteer Photograph", "Required");
    }
    if (!formik.values.backgroundConsent) {
      addIfMissing(
        "Background Verification Consent",
        "You must agree to background verification"
      );
    }
    if (formik.values.priorExperience.length === 0) {
      addIfMissing("Prior Experience", "Please select at least one option");
    }

    if (errorsArray.length > 0) {
      setValidationErrors(errorsArray);
      setShowValidationModal(true);
      return;
    }

    await proceedWithOtp();
  };

  const proceedWithOtp = async () => {
    const mobile = formik.values.mobileNo;
    if (!mobile || !/^[0-9]{10}$/.test(mobile)) {
      Alert.alert("Invalid", "Please enter a valid 10-digit mobile number");
      return;
    }
    const response = await commonAPICall(
        VOLUNTEEROTP + mobile,
        {},
        "post",
        dispatch
      );
if(response.status === 200){
  setOtpValues(["", "", "", "", "", ""]);
        setShowOtpModal(true);
        setTimeout(() => {
          if (otpInputRefs.current[0]) otpInputRefs.current[0].focus();
        }, 150);
}
  };

  /* ---------- OTP handlers ---------- */
  const handleOtpChange = (index, value) => {
    if (value && !/^\d+$/.test(value)) return;
    const next = [...otpValues];
    next[index] = value.slice(-1);
    setOtpValues(next);
    if (value && index < 5) otpInputRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyPress = (index, e) => {
    if (e.nativeEvent.key === "Backspace") {
      if (!otpValues[index] && index > 0) {
        otpInputRefs.current[index - 1]?.focus();
      }
    }
  };

  const handleResendOtp = async () => {
    const mobile = formik.values.mobileNo;
    if (!mobile) return;
    try {
      const response = await commonAPICall(
        VOLUNTEEROTP + mobile,
        {},
        "post",
        dispatch
      );
      if (response.status === 200) {
        setOtpValues(["", "", "", "", "", ""]);
        otpInputRefs.current[0]?.focus();
      } else {
        Alert.alert("Failed", "Failed to resend OTP");
      }
    } catch {
      Alert.alert("Error", "Something went wrong");
    }
  };

  const handleCloseModal = () => {
    setShowOtpModal(false);
    setOtpValues(["", "", "", "", "", ""]);
  };

  const handleSubmitWithOtp = async () => {
    const otpString = otpValues.join("");
    if (otpString.length !== 6) {
      Alert.alert("Incomplete", "Please enter complete 6-digit OTP");
      return;
    }

    setIsSubmitting(true);
    try {
      const otpPayload = { mobileNo: formik.values.mobileNo, otp: otpString };
      const res = await commonAPICall(
        VOLUNTEEROTPVERIFY,
        otpPayload,
        "POST",
        dispatch
      );

      if (
        res?.data?.status === "failure" ||
        res?.data?.message === "Invalid OTP."
      ) {
        Alert.alert("Invalid OTP", "The OTP you entered is incorrect.");
        return;
      }

      const finalValues = { ...formik.values, otp: otpString };
      const registrationResponse = await commonAPICall(
        CREATEVOLUNTEER,
        finalValues,
        "POST",
        dispatch
      );
      if (registrationResponse?.status === 200) {
        formik.resetForm();
        setMandals([]);
        setVillages([]);
        setOtpValues(["", "", "", "", "", ""]);
        setShowOtpModal(false);
        Alert.alert("Success", "Volunteer registered successfully.");
      } else {
        Alert.alert("Failed", "Registration failed. Please try again.");
      }
    } catch (e) {
      console.error("OTP / Registration Error:", e);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ---------- Side effects (cascade) ---------- */
  useEffect(() => {
    if (formik.values.physicalFitness === "false") {
      setShowFieldDuty(false);
      setShowActivities(false);
      formik.setFieldValue("fieldDuty", "");
      formik.setFieldValue("volunteerInvolvement", []);
      formik.setFieldValue("otherVolunteerInvolvement", "");
    } else if (formik.values.physicalFitness === "true") {
      setShowFieldDuty(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.physicalFitness]);

  useEffect(() => {
    if (formik.values.fieldDuty === "true") {
      setShowActivities(true);
      setActivityOptions(allActivities);
    } else if (formik.values.fieldDuty === "false") {
      setShowActivities(true);
      setActivityOptions([
        ...supportActivities,
        { value: "12", label: "Others" },
      ]);
    } else {
      setShowActivities(false);
      formik.setFieldValue("volunteerInvolvement", []);
      formik.setFieldValue("otherVolunteerInvolvement", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.fieldDuty]);

  /* ---------- Checkbox helpers ---------- */
  const handleExperience = (value, checked) => {
    let values = [...formik.values.priorExperience];
    if (value === "5") {
      values = checked ? ["5"] : [];
    } else {
      values = values.filter((v) => v !== "5");
      if (checked) values.push(value);
      else values = values.filter((v) => v !== value);
    }
    formik.setFieldValue("priorExperience", values);
  };

  const toggleInvolvement = (value) => {
    const current = [...formik.values.volunteerInvolvement];
    const idx = current.indexOf(value);
    if (idx > -1) current.splice(idx, 1);
    else current.push(value);
    formik.setFieldValue("volunteerInvolvement", current);
  };

  /* ---------- Aadhaar mask ---------- */
  const maskAadhaar = (value) => {
    const digits = String(value || "")
      .replace(/\D/g, "")
      .slice(0, 12);
    return digits
      .split("")
      .map((d, i) => (i < 2 || i >= 8 ? d : "X"))
      .join("")
      .replace(/(.{4})/g, "$1 ")
      .trim();
  };

  /* ---------- Photo picker ---------- */
  const handlePickPhoto = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission denied", "Gallery permission is required.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (result.canceled) return;
      const asset = result.assets[0];

      // TODO: upload `asset.uri` to your bucket (S3/ImageBucket), then
      // set the returned URL into formik. For local testing we store the URI.
      formik.setFieldValue("volunteerPhoto", asset.uri);
    } catch (e) {
      Alert.alert("Error", "Could not pick image.");
    }
  };

  /* ---------- Field-level error renderer ---------- */
  const err = (name) =>
    formik.touched[name] && formik.errors[name] ? (
      <Text style={styles.errorText}>{String(formik.errors[name])}</Text>
    ) : null;

  /* ==========================================================
     RENDER
     ========================================================== */
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation?.goBack?.()}
        >
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>VAJRAA Registration</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Context ribbon */}
      <View style={styles.ribbon}>
        <Ionicons
          name="information-circle-outline"
          size={16}
          color={GREEN.deep}
        />
        <Text style={styles.ribbonText}>{CONTEXT_HEADING}</Text>
      </View>

      <FormikProvider value={formik}>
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
            {/* ---------- Section 1: Volunteer Details ---------- */}
            <SectionHeader icon="person-outline" title="Volunteer Details" />

            <Field label="Aadhaar Number *">
              <View style={{ position: "relative" }}>
                <TextInput
                  style={[styles.input, { color: "transparent" }]}
                  value={formik.values.aadhaar}
                  onChangeText={(t) => {
                    const digits = t.replace(/\D/g, "");
                    if (digits.length <= 12) {
                      formik.setFieldValue("aadhaar", digits);
                    }
                  }}
                  onBlur={formik.handleBlur("aadhaar")}
                  maxLength={12}
                  keyboardType="numeric"
                  caretHidden
                />
                <View pointerEvents="none" style={styles.maskOverlay}>
                  <Text style={styles.maskText}>
                    {formik.values.aadhaar
                      ? maskAadhaar(formik.values.aadhaar)
                      : "Enter 12-digit Aadhaar"}
                  </Text>
                </View>
              </View>
              {err("aadhaar")}
            </Field>

            <Field label="Volunteer Name *">
              <TextInput
                style={styles.input}
                value={formik.values.volunteerName}
                onChangeText={formik.handleChange("volunteerName")}
                onBlur={formik.handleBlur("volunteerName")}
                maxLength={50}
              />
              {err("volunteerName")}
            </Field>

            <Field label="Mobile Number *">
              <TextInput
                style={styles.input}
                value={formik.values.mobileNo}
                onChangeText={(t) => {
                  const d = t.replace(/\D/g, "").slice(0, 10);
                  formik.setFieldValue("mobileNo", d);
                }}
                onBlur={formik.handleBlur("mobileNo")}
                keyboardType="numeric"
                maxLength={10}
              />
              {err("mobileNo")}
            </Field>

            <Field label="Gender *">
              <PillGroup
                options={[
                  { label: "Male", value: "Male" },
                  { label: "Female", value: "Female" },
                  { label: "Other", value: "Others" },
                ]}
                value={formik.values.gender}
                onChange={(v) => formik.setFieldValue("gender", v)}
              />
              {err("gender")}
            </Field>

          <Field label="Date of Birth (YYYY-MM-DD) *">
  <TouchableOpacity
    activeOpacity={0.8}
    onPress={() => setShowDatePicker(true)}
  >
    <TextInput
      style={styles.input}
      value={formik.values.dateOfBirth}
      placeholder="YYYY-MM-DD"
      editable={false}
      pointerEvents="none"
    />
  </TouchableOpacity>

  {showDatePicker && (
    <DateTimePicker
      value={
        formik.values.dateOfBirth
          ? new Date(`${formik.values.dateOfBirth}T00:00:00`)
          : new Date()
      }
      mode="date"
      display={Platform.OS === "ios" ? "spinner" : "default"}
      maximumDate={new Date()}
      onChange={(event, selectedDate) => {
        if (Platform.OS === "android") {
          setShowDatePicker(false);
        }

        if (event.type === "set" && selectedDate) {
          const formattedDate = [
            selectedDate.getFullYear(),
            String(selectedDate.getMonth() + 1).padStart(2, "0"),
            String(selectedDate.getDate()).padStart(2, "0"),
          ].join("-");

          formik.setFieldValue("dateOfBirth", formattedDate);
          formik.setFieldTouched("dateOfBirth", true);
        }
      }}
    />
  )}

  {err("dateOfBirth")}
</Field>
            {/* ---------- Section 2: Physical Fitness ---------- */}
            <SectionHeader
              icon="fitness-outline"
              title="Physical Fitness & Duty Preference"
            />

            <Field label="Physical Fitness Status *">
              <PillGroup
                options={[
                  { label: "Physically Fit", value: "true" },
                  { label: "Physically Unfit", value: "false" },
                ]}
                value={formik.values.physicalFitness}
                onChange={(v) => {
                  formik.setFieldValue("physicalFitness", v);
                  formik.setFieldValue("fieldDuty", "");
                  formik.setFieldValue("volunteerInvolvement", []);
                  formik.setFieldValue("otherVolunteerInvolvement", "");
                }}
              />
              {err("physicalFitness")}
            </Field>

            {showFieldDuty && (
              <Field label="Willing for Field Duty *">
                <PillGroup
                  options={[
                    { label: "Yes", value: "true" },
                    { label: "No", value: "false" },
                  ]}
                  value={formik.values.fieldDuty}
                  onChange={(v) => {
                    formik.setFieldValue("fieldDuty", v);
                    formik.setFieldValue("volunteerInvolvement", []);
                    formik.setFieldValue("otherVolunteerInvolvement", "");
                  }}
                />
                {err("fieldDuty")}
              </Field>
            )}

            {showActivities && (
              <>
                <Field
                  label={
                    formik.values.fieldDuty === "true"
                      ? "Activity of Interest (All Activities) *"
                      : "Activity of Interest (Support) *"
                  }
                >
                  <View style={styles.checkList}>
                    {activityOptions.map((opt) => {
                      const checked =
                        formik.values.volunteerInvolvement.includes(opt.value);
                      return (
                        <CheckRow
                          key={opt.value}
                          label={opt.label}
                          checked={checked}
                          onPress={() => toggleInvolvement(opt.value)}
                        />
                      );
                    })}
                  </View>
                  {err("volunteerInvolvement")}
                </Field>

                {formik.values.volunteerInvolvement.includes("12") && (
                  <Field label="Specify Other Activity *">
                    <TextInput
                      style={styles.input}
                      value={formik.values.otherVolunteerInvolvement}
                      onChangeText={formik.handleChange(
                        "otherVolunteerInvolvement"
                      )}
                      maxLength={100}
                    />
                    {err("otherVolunteerInvolvement")}
                  </Field>
                )}
              </>
            )}

            {/* ---------- Section 3: Address ---------- */}
            <SectionHeader
              icon="location-outline"
              title="Identity & Address Details"
            />

            <Field label="District *">
              <View style={styles.pickerWrap}>
                <Picker
                  selectedValue={formik.values.district}
                  onValueChange={onDistrictChange}
                >
                  <Picker.Item label="Select District" value="" />
                  {new_dist.map((dist) => (
  <Picker.Item
    key={dist.dist_code}
    label={dist.dist_name}
    value={dist.dist_code}
  />
))}
                </Picker>
              </View>
              {err("district")}
            </Field>
            <Field label="Mandal *">
              <View style={styles.pickerWrap}>
                <Picker
                  selectedValue={formik.values.mandal}
                  onValueChange={onMandalChange}
                  enabled={mandals.length > 0}
                >
                  <Picker.Item label="Select Mandal" value="" />
                  {mandals.map((m, i) => (
                      <Picker.Item
                        key={`${m.mandal_code}-${i}`}
                        label={m.mandal_name}
                        value={m.mandal_code}
                      />
                    )
                  )}
                </Picker>
              </View>
              {err("mandal")}
            </Field>
            <Field label="Village *">
              <View style={styles.pickerWrap}>
                <Picker
                  selectedValue={formik.values.village}
                  onValueChange={(v) => formik.setFieldValue("village", v)}
                  enabled={villages.length > 0}
                >
                  <Picker.Item label="Select Village" value="" />
                  {villages.map((v, i) => (
                      <Picker.Item
                        key={`${v.village_code}-${i}`}
                        label={v.village_name}
                        value={v.village_code}
                      />
                    ))}
                </Picker>
              </View>
              {err("village")}
            </Field>

            <Field label="Survey / House No *">
              <TextInput
                style={styles.input}
                value={formik.values.surveyOrHouseNo}
                onChangeText={formik.handleChange("surveyOrHouseNo")}
                onBlur={formik.handleBlur("surveyOrHouseNo")}
              />
              {err("surveyOrHouseNo")}
            </Field>

            <Field label="Landmark *">
              <TextInput
                style={styles.input}
                value={formik.values.landmark}
                onChangeText={formik.handleChange("landmark")}
                onBlur={formik.handleBlur("landmark")}
              />
              {err("landmark")}
            </Field>

            <Field label="Pin Code *">
              <TextInput
                style={styles.input}
                value={formik.values.pinCode}
                onChangeText={(t) => {
                  const d = t.replace(/\D/g, "").slice(0, 6);
                  formik.setFieldValue("pinCode", d);
                }}
                onBlur={formik.handleBlur("pinCode")}
                keyboardType="numeric"
                maxLength={6}
              />
              {err("pinCode")}
            </Field>

            {/* ---------- Section 4: Skills & Background ---------- */}
            <SectionHeader
              icon="school-outline"
              title="Skills & Background Details"
            />

            <Field label="Prior Experience *">
              <View style={styles.checkList}>
                {[
                  { value: "1", label: "Wildlife" },
                  { value: "2", label: "National Service Scheme" },
                  { value: "3", label: "National Cadet Corps" },
                  { value: "4", label: "Home Guards" },
                  { value: "5", label: "None" },
                ].map((opt) => (
                  <CheckRow
                    key={opt.value}
                    label={opt.label}
                    checked={formik.values.priorExperience.includes(opt.value)}
                    onPress={() =>
                      handleExperience(
                        opt.value,
                        !formik.values.priorExperience.includes(opt.value)
                      )
                    }
                  />
                ))}
              </View>
              {err("priorExperience")}
            </Field>

            <Field label="Volunteer Photograph *">
              <TouchableOpacity
                style={styles.uploadBtn}
                onPress={() =>
                                          ImageBucketRN(
                                            formik,
                                            "APFD/CAMPA/registration-photos/", // same path as web
                                            `volunteerPhoto`,    // same field name
                                            20971520,                      // 20 MB
                                            "all",                         // camera / gallery / files
                                            dispatch                       // required by util
                                          )
                                        }
              >
                <Ionicons name="image-outline" size={18} color="#fff" />
                <Text style={styles.uploadBtnText}>
                  {formik.values.volunteerPhoto ? "Change Photo" : "Pick Photo"}
                </Text>
              </TouchableOpacity>
              {formik.values.volunteerPhoto ? (
                <Image
                  source={{ uri: formik.values.volunteerPhoto }}
                  style={styles.photoPreview}
                />
              ) : null}
              {err("volunteerPhoto")}
            </Field>

            <Field label="Declaration *">
              <TouchableOpacity
                style={styles.consentRow}
                activeOpacity={0.8}
                onPress={() =>
                  formik.setFieldValue(
                    "backgroundConsent",
                    !formik.values.backgroundConsent
                  )
                }
              >
                <Ionicons
                  name={
                    formik.values.backgroundConsent
                      ? "checkbox"
                      : "square-outline"
                  }
                  size={22}
                  color={
                    formik.values.backgroundConsent ? GREEN.leaf : GREEN.muted
                  }
                />
                <Text style={styles.consentText}>
                  I hereby declare that the information furnished by me in this
                  application is true, complete, and correct to the best of my
                  knowledge and belief. I understand that if any information
                  provided is found to be false, incorrect, or misleading at any
                  stage, my registration shall be liable to be cancelled, and I
                  shall be responsible for any legal action taken by the
                  concerned department/authority, as per applicable rules and
                  regulations.
                </Text>
              </TouchableOpacity>
              {err("backgroundConsent")}
            </Field>

            {/* Get OTP button */}
            <TouchableOpacity
              style={[styles.submitBtn, isSubmitting && { opacity: 0.6 }]}
              disabled={isSubmitting}
              onPress={handleGetOtp}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="lock-open-outline" size={18} color="#fff" />
                  <Text style={styles.submitBtnText}>Get OTP & Submit</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </FormikProvider>

      {/* ---------- Validation errors modal ---------- */}
      <Modal
        visible={showValidationModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowValidationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.validationHeader}>
              <Ionicons name="alert-circle" size={20} color={GREEN.warning} />
              <Text style={styles.modalTitle}>Please fill all fields</Text>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {validationErrors.map((e, i) => (
                <View key={i} style={styles.validationRow}>
                  <Ionicons name="close-circle" size={16} color={GREEN.danger} />
                  <Text style={styles.validationText}>
                    <Text style={{ fontWeight: "800" }}>{e.field}: </Text>
                    {e.message}
                  </Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => setShowValidationModal(false)}
            >
              <Text style={styles.modalPrimaryBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ---------- OTP modal ---------- */}
      <Modal
        visible={showOtpModal}
        animationType="slide"
        transparent
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Enter OTP</Text>
            <Text style={styles.modalSub}>
              A 6-digit OTP was sent to{" "}
              <Text style={{ fontWeight: "800" }}>
                {formik.values.mobileNo}
              </Text>
            </Text>

            <View style={styles.otpRow}>
              {otpValues.map((v, i) => (
                <TextInput
                  key={i}
                  ref={(el) => (otpInputRefs.current[i] = el)}
                  style={styles.otpInput}
                  value={v}
                  maxLength={1}
                  keyboardType="numeric"
                  onChangeText={(t) => handleOtpChange(i, t)}
                  onKeyPress={(e) => handleOtpKeyPress(i, e)}
                  selectTextOnFocus
                />
              ))}
            </View>

            <TouchableOpacity
              style={styles.resendBtn}
              onPress={handleResendOtp}
              disabled={isSubmitting}
            >
              <Text style={styles.resendText}>Resend OTP</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modalPrimaryBtn,
                (isSubmitting || otpValues.join("").length !== 6) && {
                  opacity: 0.6,
                },
              ]}
              disabled={isSubmitting || otpValues.join("").length !== 6}
              onPress={handleSubmitWithOtp}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.modalPrimaryBtnText}>
                  Verify OTP & Submit
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalSecondaryBtn}
              onPress={handleCloseModal}
            >
              <Text style={styles.modalSecondaryBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default VolunteerRegistration;

/* ==========================================================
   Small reusable UI subcomponents
   ========================================================== */
function SectionHeader({ icon, title }) {
  return (
    <View style={styles.sectionHeader}>
      <Ionicons name={icon} size={16} color="#fff" />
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

function PillGroup({ options, value, onChange }) {
  return (
    <View style={styles.pillRow}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <TouchableOpacity
            key={o.value}
            onPress={() => onChange(o.value)}
            activeOpacity={0.8}
            style={[styles.pill, active && styles.pillActive]}
          >
            <Text style={[styles.pillText, active && styles.pillTextActive]}>
              {o.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function CheckRow({ label, checked, onPress }) {
  return (
    <TouchableOpacity
      style={styles.checkRow}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons
        name={checked ? "checkbox" : "square-outline"}
        size={20}
        color={checked ? GREEN.leaf : GREEN.muted}
      />
      <Text style={styles.checkLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ==========================================================
   Styles
   ========================================================== */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: GREEN.page },

  header: {
    backgroundColor: GREEN.deep,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: { padding: 6 },
  headerTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    flex: 1,
    textAlign: "center",
  },

  ribbon: {
    backgroundColor: GREEN.pale,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: GREEN.border,
  },
  ribbonText: { color: GREEN.deep, fontSize: 12, fontWeight: "700", flex: 1 },

  body: { flex: 1, backgroundColor: GREEN.page },
  bodyContent: { padding: 14 },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
    marginBottom: 12,
  },
  sectionHeaderText: { color: "#fff", fontWeight: "800", fontSize: 13 },

  fieldLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.text,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: GREEN.text,
    backgroundColor: "#fff",
  },
  pickerWrap: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  maskOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  maskText: { fontSize: 13, color: GREEN.text, letterSpacing: 1 },
  errorText: {
    color: GREEN.danger,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "600",
  },

  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    backgroundColor: "#fff",
  },
  pillActive: { backgroundColor: GREEN.leaf, borderColor: GREEN.leaf },
  pillText: { fontSize: 12, fontWeight: "700", color: GREEN.muted },
  pillTextActive: { color: "#fff" },

  checkList: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    backgroundColor: "#fff",
    padding: 10,
    gap: 8,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  checkLabel: { fontSize: 13, color: GREEN.text, fontWeight: "600" },

  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    paddingVertical: 12,
    borderRadius: 10,
  },
  uploadBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },

  photoPreview: {
    width: 120,
    height: 120,
    borderRadius: 10,
    marginTop: 10,
    borderWidth: 2,
    borderColor: GREEN.border,
  },

  consentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    padding: 10,
    backgroundColor: "#fff",
  },
  consentText: {
    flex: 1,
    fontSize: 11,
    color: GREEN.text,
    lineHeight: 16,
  },

  submitBtn: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    paddingVertical: 14,
    borderRadius: 12,
  },
  submitBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },

  /* Modals */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    width: SCREEN_W - 40,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: GREEN.text,
    textAlign: "center",
  },
  modalSub: {
    fontSize: 12,
    color: GREEN.muted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 16,
  },
  validationHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 12,
  },
  validationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FDECEA",
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  validationText: { flex: 1, fontSize: 12, color: GREEN.text },

  otpRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginBottom: 12,
  },
  otpInput: {
    width: 42,
    height: 52,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: GREEN.text,
    backgroundColor: "#fff",
  },
  resendBtn: { alignSelf: "center", paddingVertical: 8, marginBottom: 12 },
  resendText: { color: GREEN.blue, fontWeight: "800", fontSize: 12 },

  modalPrimaryBtn: {
    backgroundColor: GREEN.leaf,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 6,
  },
  modalPrimaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  modalSecondaryBtn: {
    backgroundColor: "#E2E8F0",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 8,
  },
  modalSecondaryBtnText: { color: GREEN.text, fontWeight: "800", fontSize: 13 },
});
