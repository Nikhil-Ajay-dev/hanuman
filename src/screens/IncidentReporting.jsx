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
import {
  commonAPICall,
  CONTEXT_HEADING,
  createIncident,
  GETANIMALS,
  GETINCIDENTS,
  VOLUNTEERMOBILEOTP,
} from "../utils/utils";
import ImageBucketRN from "../utils/ImageBucketRN";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  GetMandalsNew,
  GetVillagesNew,
  new_dist,
} from "../utils/CommonFunctions";
import { Picker } from "@react-native-picker/picker";
import { globalStyes } from "./GlobalStyles";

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
  mint: "#A5D6A7",
  ink: "#0F3D14",
};

const { width: SCREEN_W } = Dimensions.get("window");

/* ---------- Static options ---------- */
const LOCATION_TYPES = [
  { value: "1", label: "Temple" },
  { value: "2", label: "Mosque" },
  { value: "3", label: "Church" },
  { value: "4", label: "School" },
  { value: "5", label: "College" },
  { value: "6", label: "Hospital" },
  { value: "7", label: "Residential Area" },
  { value: "8", label: "Market Area" },
  { value: "9", label: "Government Office" },
  { value: "10", label: "Forest Fringe Village" },
  { value: "11", label: "Highway" },
  { value: "12", label: "Tourist Spot" },
  { value: "13", label: "Agricultural Field" },
  { value: "14", label: "Others" },
];

const SEVERITY_OPTIONS = [
  { value: "Low", label: "Low" },
  { value: "Medium", label: "Medium" },
  { value: "High", label: "High" },
  { value: "Critical", label: "Critical" },
];

const LABELS = {
  district: "District",
  mandal: "Mandal",
  village: "Village",
  animalId: "Animal Involved",
  incidentTypeId: "Incident Type",
  incidentDate: "Date of Incident",
  incidentTime: "Time of Incident",
  latitude: "Latitude",
  longitude: "Longitude",
  severityOfUrgency: "Severity",
  landmark: "Landmark",
  mobileNo: "Mobile No",
  description: "Description",
  animalCount: "Animal Count",
  incidentLocationId: "Location Type",
  otherIncidentLocation: "Other Incident Location",
  incidentPhotos: "Incident Photos",
};

/* ---------- Helpers ---------- */
const convertToAMPM = (time) => {
  if (!time) return "";
  const [h, m] = time.split(":");
  const hours = Number(h);
  const ampm = hours >= 12 ? "PM" : "AM";
  const display = hours % 12 || 12;
  return `${display}:${m} ${ampm}`;
};

/* ==========================================================
   MAIN SCREEN
   ========================================================== */
const IncidentReporting = ({ navigation }) => {
  const dispatch = useDispatch();

  const [ANIMALS, setAnimals] = useState([]);
  const [INCIDENTS, setIncidents] = useState([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [status, setStatus] = useState(false);
  const [showIncidentDatePicker, setShowIncidentDatePicker] = useState(false);
  const [showIncidentTimePicker, setShowIncidentTimePicker] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpValues, setOtpValues] = useState(["", "", "", "", "", ""]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);

  const [openPicker, setOpenPicker] = useState(null);

  const otpInputRefs = useRef([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  /* ---------- Validation ---------- */
  const validationSchema = Yup.object().shape({
    district: Yup.string().required("District is required"),
    mandal: Yup.string().required("Mandal is required"),
    village: Yup.string().required("Village is required"),
    animalId: Yup.string().required("Animal is required"),
    incidentTypeId: Yup.string().required("Incident type is required"),
    incidentDate: Yup.date()
      .required("Incident date is required")
      .max(new Date(), "Date cannot be in the future"),
    incidentTime: Yup.string().required("Incident time is required"),
    latitude: Yup.number().required("Latitude is required"),
    longitude: Yup.number().required("Longitude is required"),
    severityOfUrgency: Yup.string().required("Severity is required"),
    landmark: Yup.string().required("Landmark is required"),
    mobileNo: Yup.string().required("Mobile No is required"),
    description: Yup.string().required("Description is required"),
    animalCount: Yup.string().required("Required"),
    incidentLocationId: Yup.string().required("Required"),
    otherIncidentLocation: Yup.string().test(
      "other-location-required",
      "Please enter other incident location",
      function (value) {
        const { incidentLocationId } = this.parent;
        if (incidentLocationId === "14") return value && value.trim() !== "";
        return true;
      },
    ),
    incidentPhotos: Yup.array()
      .of(Yup.string().required("Photo is required"))
      .min(1, "At least one photo is required"),
  });

  const incidentFormik = useFormik({
    initialValues: {
      district: "",
      mandal: "",
      village: "",
      animalId: "",
      incidentTypeId: "",
      incidentPhotos: [""],
      incidentDate: "",
      incidentTime: "",
      latitude: "",
      longitude: "",
      description: "",
      severityOfUrgency: "",
      landmark: "",
      mobileNo: "",
      incidentLocationId: "",
      otherIncidentLocation: "",
      animalCount: "",
    },
    validationSchema,
    onSubmit: async () => {},
  });

  /* ---------- Set date, time, and location on mount ---------- */
  useEffect(() => {
    (async () => {
      const now = new Date();
      incidentFormik.setFieldValue(
        "incidentDate",
        now.toISOString().split("T")[0],
      );
      incidentFormik.setFieldValue(
        "incidentTime",
        now.toTimeString().slice(0, 5),
      );

      try {
        const { status: perm } =
          await Location.requestForegroundPermissionsAsync();
        if (perm !== "granted") {
          setPageLoading(false);
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        incidentFormik.setFieldValue("latitude", pos.coords.latitude);
        incidentFormik.setFieldValue("longitude", pos.coords.longitude);
      } catch (e) {
        // silently fail — user can still enter coordinates
      } finally {
        setPageLoading(false);
      }
    })();
  }, [status]);

  /* ---------- APIs ---------- */
  const getAnimals = async () => {
    try {
      const response = await commonAPICall(GETANIMALS, {}, "get", dispatch);
      if (response.status === 200) {
        setAnimals(response.data.Animal_Master || []);
      }
    } catch (e) {
      console.warn("getAnimals error", e?.message);
    }
  };

  const getIncidents = async (animalId) => {
    try {
      const base = String(GETINCIDENTS || "");
      const url = /\?.*=$/.test(base)
        ? `${base}${animalId}`
        : `${base}${base.includes("?") ? "&" : "?"}animalId=${animalId}`;
      const response = await commonAPICall(url, {}, "get", dispatch);
      if (response.status === 200) {
        const list =
          response.data?.Animal_Incident_Types ??
          response.data?.Incident_Types ??
          response.data?.data ??
          [];
        setIncidents(Array.isArray(list) ? list : []);
      }
    } catch (e) {
      console.warn("getIncidents error", e?.message);
    }
  };

  useEffect(() => {
    getAnimals();
  }, []);

  /* ---------- OTP flow ---------- */
  const GetOtp = async (mobileNo) => {
    const errors = await incidentFormik.validateForm();
    const { otp, ...errorsWithoutOtp } = errors;

    if (Object.keys(errorsWithoutOtp).length > 0) {
      const errorList = Object.keys(errorsWithoutOtp).map((key) => ({
        field: key,
        message: String(errorsWithoutOtp[key]),
      }));
      setValidationErrors(errorList);
      setShowValidationModal(true);
      return;
    }

    if (mobileNo.length !== 10) {
      Alert.alert("Invalid", "Please enter valid mobile number");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await commonAPICall(
        VOLUNTEERMOBILEOTP + mobileNo,
        {},
        "post",
        dispatch,
      );
      if (response.status === 200) {
        setStatus(true);
        setShowOtpModal(true);
        setOtpValues(["", "", "", "", "", ""]);
        setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
      } else {
        Alert.alert("Failed", "Failed to send OTP.");
      }
    } catch (e) {
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (value && !/^\d+$/.test(value)) return;
    const next = [...otpValues];
    next[index] = value.slice(-1);
    setOtpValues(next);
    if (value && index < 5) otpInputRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyPress = (index, e) => {
    if (e.nativeEvent.key === "Backspace" && !otpValues[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmitWithOtp = async () => {
    const otp = otpValues.join("");
    if (otp.length !== 6) {
      Alert.alert("Incomplete", "Please enter complete 6-digit OTP");
      return;
    }

    const errors = await incidentFormik.validateForm();
    if (Object.keys(errors).length > 0) {
      setShowOtpModal(false);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await commonAPICall(
        createIncident,
        {
          ...incidentFormik.values,
          incidentTime: convertToAMPM(incidentFormik.values.incidentTime),
          otp,
        },
        "POST",
        dispatch,
      );

      if (response.status === 200) {
        incidentFormik.resetForm();
        setStatus(false);
        setShowOtpModal(false);
        setOtpValues(["", "", "", "", "", ""]);
        Alert.alert("Success", "Incident reported successfully.");
      } else {
        Alert.alert("Failed", "Failed to report incident. Please try again.");
      }
    } catch (e) {
      Alert.alert("Error", "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setShowOtpModal(false);
    setOtpValues(["", "", "", "", "", ""]);
  };

  /* ---------- Field error renderer ---------- */
  const err = (name) =>
    incidentFormik.touched[name] && incidentFormik.errors[name] ? (
      <Text style={styles.errorText}>
        {String(incidentFormik.errors[name])}
      </Text>
    ) : null;

  /* ---------- Selected label helpers ---------- */
  const selectedAnimalLabel = () => {
    const a = ANIMALS.find(
      (x) => String(x.animal_id) === incidentFormik.values.animalId,
    );
    return a ? a.animal_name : "Select Animal";
  };
  const selectedIncidentLabel = () => {
    const i = INCIDENTS.find(
      (x) =>
        String(x.incident_type_id) === incidentFormik.values.incidentTypeId,
    );
    return i ? i.incident_type : "Select Type";
  };
  const selectedLocationLabel = () => {
    const o = LOCATION_TYPES.find(
      (x) => x.value === incidentFormik.values.incidentLocationId,
    );
    return o ? o.label : "-- Select Location Type --";
  };
  const selectedSeverityLabel = () => {
    const s = SEVERITY_OPTIONS.find(
      (x) => x.value === incidentFormik.values.severityOfUrgency,
    );
    return s ? s.label : "Select Severity";
  };

  const onDistrictChange = (value) => {
    incidentFormik.setFieldValue("district", value);
    incidentFormik.setFieldValue("mandal", "");
    incidentFormik.setFieldValue("village", "");
    setMandals([]);
    setVillages([]);
    if (value) GetMandalsNew(value, setMandals, dispatch);
  };
  const onMandalChange = (value) => {
    incidentFormik.setFieldValue("mandal", value);
    incidentFormik.setFieldValue("village", "");
    setVillages([]);
    if (value)
      GetVillagesNew(
        incidentFormik.values.district,
        value,
        setVillages,
        dispatch,
      );
  };

  /* ==========================================================
     RENDER
     ========================================================== */
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* ---- CARD-STYLE HEADER ---- */}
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
              Incident Reporting
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {CONTEXT_HEADING}
            </Text>
          </View>

          <View style={styles.headerDot} />
        </View>
      </View>

      <FormikProvider value={incidentFormik}>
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
            {/* ---------- Section: Incident details ---------- */}
            <SectionHeader icon="paw-outline" title="Incident Details" />

            <Field label="Animal Involved *">
              <SelectRow
                value={selectedAnimalLabel()}
                onPress={() => setOpenPicker("animal")}
              />
              {err("animalId")}
            </Field>

            <Field label="Animal Count *">
              <TextInput
                style={styles.input}
                value={incidentFormik.values.animalCount}
                onChangeText={(t) =>
                  incidentFormik.setFieldValue(
                    "animalCount",
                    t.replace(/\D/g, "").slice(0, 5),
                  )
                }
                keyboardType="numeric"
                maxLength={5}
              />
              {err("animalCount")}
            </Field>

            <Field label="Location Type *">
              <SelectRow
                value={selectedLocationLabel()}
                onPress={() => setOpenPicker("location")}
              />
              {err("incidentLocationId")}
            </Field>

            {incidentFormik.values.incidentLocationId === "14" && (
              <Field label="Other Incident Location *">
                <TextInput
                  style={styles.input}
                  value={incidentFormik.values.otherIncidentLocation}
                  onChangeText={incidentFormik.handleChange(
                    "otherIncidentLocation",
                  )}
                />
                {err("otherIncidentLocation")}
              </Field>
            )}

            <Field label="Incident Type *">
              <SelectRow
                value={selectedIncidentLabel()}
                onPress={() => {
                  if (!incidentFormik.values.animalId) {
                    Alert.alert(
                      "Select Animal first",
                      "Please choose an animal before selecting incident type.",
                    );
                    return;
                  }
                  setOpenPicker("type");
                }}
              />
              {err("incidentTypeId")}
            </Field>

            {/* Date of Incident */}
            <Field label="Date of Incident * (YYYY-MM-DD)">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowIncidentDatePicker(true)}
              >
                <TextInput
                  style={styles.input}
                  value={incidentFormik.values.incidentDate}
                  placeholder="YYYY-MM-DD"
                  editable={false}
                  pointerEvents="none"
                />
              </TouchableOpacity>

              {showIncidentDatePicker && (
                <DateTimePicker
                  value={
                    incidentFormik.values.incidentDate
                      ? new Date(
                          `${incidentFormik.values.incidentDate}T00:00:00`,
                        )
                      : new Date()
                  }
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  maximumDate={new Date()}
                  onChange={(event, selectedDate) => {
                    if (Platform.OS === "android") {
                      setShowIncidentDatePicker(false);
                    }

                    if (event.type === "set" && selectedDate) {
                      const formattedDate = [
                        selectedDate.getFullYear(),
                        String(selectedDate.getMonth() + 1).padStart(2, "0"),
                        String(selectedDate.getDate()).padStart(2, "0"),
                      ].join("-");

                      incidentFormik.setFieldValue(
                        "incidentDate",
                        formattedDate,
                      );
                    }
                  }}
                />
              )}

              {err("incidentDate")}
            </Field>

            {/* Time of Incident */}
            <Field label="Time of Incident * (HH:MM, 24h)">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowIncidentTimePicker(true)}
              >
                <TextInput
                  style={styles.input}
                  value={incidentFormik.values.incidentTime}
                  placeholder="HH:MM"
                  editable={false}
                  pointerEvents="none"
                />
              </TouchableOpacity>

              {showIncidentTimePicker && (
                <DateTimePicker
                  value={
                    incidentFormik.values.incidentTime
                      ? (() => {
                          const [hours, minutes] =
                            incidentFormik.values.incidentTime.split(":");
                          const date = new Date();
                          date.setHours(Number(hours), Number(minutes), 0, 0);
                          return date;
                        })()
                      : new Date()
                  }
                  mode="time"
                  is24Hour={true}
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(event, selectedTime) => {
                    if (Platform.OS === "android") {
                      setShowIncidentTimePicker(false);
                    }

                    if (event.type === "set" && selectedTime) {
                      const formattedTime = [
                        String(selectedTime.getHours()).padStart(2, "0"),
                        String(selectedTime.getMinutes()).padStart(2, "0"),
                      ].join(":");

                      incidentFormik.setFieldValue(
                        "incidentTime",
                        formattedTime,
                      );
                    }
                  }}
                />
              )}

              {err("incidentTime")}
            </Field>

            <Field label="Latitude *">
              {pageLoading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={GREEN.leaf} />
                  <Text style={styles.loadingText}>Fetching location…</Text>
                </View>
              ) : (
                <TextInput
                  style={[styles.input, styles.readOnly]}
                  value={String(incidentFormik.values.latitude)}
                  editable={false}
                />
              )}
              {err("latitude")}
            </Field>

            <Field label="Longitude *">
              {pageLoading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={GREEN.leaf} />
                  <Text style={styles.loadingText}>Fetching location…</Text>
                </View>
              ) : (
                <TextInput
                  style={[styles.input, styles.readOnly]}
                  value={String(incidentFormik.values.longitude)}
                  editable={false}
                />
              )}
              {err("longitude")}
            </Field>

            <Field label="Severity of Categorization *">
              <SelectRow
                value={selectedSeverityLabel()}
                onPress={() => setOpenPicker("severity")}
              />
              {err("severityOfUrgency")}
            </Field>

            {/* ---------- Section: Photos ---------- */}
            <SectionHeader icon="camera-outline" title="Incident Photos" />

            <FieldArray name="incidentPhotos">
              {({ remove, push }) => (
                <View>
                  {incidentFormik.values.incidentPhotos.map((image, index) => (
                    <View key={index} style={styles.photoRow}>
                      <TouchableOpacity
                        style={styles.photoBtn}
                        onPress={() =>
                          ImageBucketRN(
                            incidentFormik,
                            "APFD/CAMPA/incident-photos/",
                            `incidentPhotos[${index}]`,
                            20971520,
                            "all",
                            dispatch,
                          )
                        }
                      >
                        <Ionicons name="image-outline" size={18} color="#fff" />
                        <Text style={styles.photoBtnText}>
                          {image
                            ? `Change Photo ${index + 1}`
                            : `Pick Photo ${index + 1}`}
                        </Text>
                      </TouchableOpacity>
                      {image ? (
                        <Image
                          source={{ uri: image }}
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
                    onPress={() => push("")}
                  >
                    <Ionicons name="add" size={16} color="#fff" />
                    <Text style={styles.addBtnText}>Add Photo</Text>
                  </TouchableOpacity>
                  {typeof incidentFormik.errors.incidentPhotos === "string" &&
                    incidentFormik.touched.incidentPhotos && (
                      <Text style={styles.errorText}>
                        {incidentFormik.errors.incidentPhotos}
                      </Text>
                    )}
                </View>
              )}
            </FieldArray>

            {/* ---------- Section: Address ---------- */}
            <SectionHeader icon="location-outline" title="Address Details" />

            <Field label="District *">
              <View style={globalStyes.selectBox}>
                <Picker
                  selectedValue={incidentFormik.values.district}
                  onValueChange={onDistrictChange}
                  style={globalStyes.pickerText}
                >
                  <Picker.Item label="Select District" value="" />
                  {new_dist.map((dist) => (
                    <Picker.Item
                      key={dist.dist_code}
                      label={dist.dist_name}
                      value={String(dist.dist_code)}
                    />
                  ))}
                </Picker>
              </View>
              {err("district")}
            </Field>

            <Field label="Mandal *">
              <View style={globalStyes.selectBox}>
                <Picker
                  selectedValue={incidentFormik.values.mandal}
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
                  selectedValue={incidentFormik.values.village}
                  onValueChange={(value) =>
                    incidentFormik.setFieldValue("village", value)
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

            <Field label="Landmark *">
              <TextInput
                style={styles.input}
                value={incidentFormik.values.landmark}
                onChangeText={incidentFormik.handleChange("landmark")}
              />
              {err("landmark")}
            </Field>

            <Field label="Mobile No *">
              <TextInput
                style={[styles.input, status && { backgroundColor: "#EEF2F7" }]}
                value={incidentFormik.values.mobileNo}
                onChangeText={(t) =>
                  incidentFormik.setFieldValue(
                    "mobileNo",
                    t.replace(/\D/g, "").slice(0, 10),
                  )
                }
                keyboardType="numeric"
                maxLength={10}
                editable={!status}
              />
              {err("mobileNo")}
            </Field>

            <Field label="Description / Notes *">
              <TextInput
                style={[styles.input, styles.textArea]}
                value={incidentFormik.values.description}
                onChangeText={incidentFormik.handleChange("description")}
                multiline
                numberOfLines={4}
                maxLength={500}
              />
              <Text style={styles.charCount}>
                {incidentFormik.values.description.length}/500 characters
              </Text>
              {err("description")}
            </Field>

            {/* Submit */}
            <TouchableOpacity
              style={[styles.submitBtn, isSubmitting && { opacity: 0.6 }]}
              disabled={isSubmitting}
              onPress={() => GetOtp(incidentFormik.values.mobileNo)}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="send-outline" size={18} color="#fff" />
                  <Text style={styles.submitBtnText}>
                    Get OTP & Submit Incident
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </FormikProvider>

      {/* ---------- Picker modal ---------- */}
      <Modal
        visible={!!openPicker}
        animationType="slide"
        transparent
        onRequestClose={() => setOpenPicker(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.pickerCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {openPicker === "animal"
                  ? "Select Animal"
                  : openPicker === "type"
                    ? "Select Incident Type"
                    : openPicker === "location"
                      ? "Select Location Type"
                      : "Select Severity"}
              </Text>
              <TouchableOpacity onPress={() => setOpenPicker(null)}>
                <Ionicons name="close" size={22} color={GREEN.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              {(openPicker === "animal"
                ? ANIMALS.map((a) => ({
                    value: String(a.animal_id),
                    label: a.animal_name,
                  }))
                : openPicker === "type"
                  ? INCIDENTS.map((i) => ({
                      value: String(i.incident_type_id),
                      label: i.incident_type,
                    }))
                  : openPicker === "location"
                    ? LOCATION_TYPES
                    : SEVERITY_OPTIONS
              ).map((opt) => {
                const current =
                  openPicker === "animal"
                    ? incidentFormik.values.animalId
                    : openPicker === "type"
                      ? incidentFormik.values.incidentTypeId
                      : openPicker === "location"
                        ? incidentFormik.values.incidentLocationId
                        : incidentFormik.values.severityOfUrgency;
                const active = current === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.pickerRow, active && styles.pickerRowActive]}
                    onPress={() => {
                      if (openPicker === "animal") {
                        incidentFormik.setFieldValue("animalId", opt.value);
                        incidentFormik.setFieldValue("incidentTypeId", "");
                        setIncidents([]);
                        if (opt.value) getIncidents(opt.value);
                      } else if (openPicker === "type") {
                        incidentFormik.setFieldValue(
                          "incidentTypeId",
                          opt.value,
                        );
                      } else if (openPicker === "location") {
                        incidentFormik.setFieldValue(
                          "incidentLocationId",
                          opt.value,
                        );
                      } else {
                        incidentFormik.setFieldValue(
                          "severityOfUrgency",
                          opt.value,
                        );
                      }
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

      {/* ---------- Validation errors modal ---------- */}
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

      {/* ---------- OTP modal ---------- */}
      <Modal
        visible={showOtpModal}
        animationType="slide"
        transparent
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.otpCard}>
            <Text style={styles.modalTitle}>Enter OTP</Text>
            <Text style={styles.modalSub}>
              A 6-digit OTP was sent to{" "}
              <Text style={{ fontWeight: "800" }}>
                {incidentFormik.values.mobileNo}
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
};

export default IncidentReporting;

/* ==========================================================
   Subcomponents
   ========================================================== */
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

/* ---------- Styles ---------- */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: GREEN.page },

  /* ========= NEW CARD HEADER ========= */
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
  headerTextWrap: {
    flex: 1,
    justifyContent: "center",
  },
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

  /* ========= BODY ========= */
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

  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  loadingText: { fontSize: 12, color: GREEN.muted },

  /* ========= SELECT ROW ========= */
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

  /* ========= PHOTO ========= */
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
    shadowColor: GREEN.ink,
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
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
    shadowColor: GREEN.ink,
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  addBtnText: { color: "#fff", fontWeight: "800", fontSize: 12 },

  /* ========= SUBMIT ========= */
  submitBtn: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: GREEN.ink,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  submitBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.3,
  },

  /* ========= MODALS ========= */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
    padding: 0,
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
    shadowColor: GREEN.ink,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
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

  /* ========= PICKER ROW ========= */
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2F7",
  },
  pickerRowActive: {
    backgroundColor: GREEN.soft,
    borderRadius: 10,
  },
  pickerRowText: { fontSize: 13, color: GREEN.text, fontWeight: "600" },
  pickerRowTextActive: { color: GREEN.leaf, fontWeight: "800" },

  /* ========= VALIDATION ========= */
  validationCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 18,
    margin: 20,
    width: SCREEN_W - 40,
    shadowColor: GREEN.ink,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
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

  /* ========= OTP ========= */
  otpCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    shadowColor: GREEN.ink,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 10,
  },
  modalSub: {
    fontSize: 12,
    color: GREEN.muted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 16,
  },
  otpRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  otpInput: {
    width: 42,
    height: 52,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: GREEN.text,
    backgroundColor: "#fff",
  },

  modalPrimaryBtn: {
    backgroundColor: GREEN.leaf,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
    shadowColor: GREEN.ink,
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  modalPrimaryBtnText: { color: "#fff", fontWeight: "900", fontSize: 13 },
  modalSecondaryBtn: {
    backgroundColor: "#E2E8F0",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  modalSecondaryBtnText: { color: GREEN.text, fontWeight: "800", fontSize: 13 },
  pickerWrap: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
});