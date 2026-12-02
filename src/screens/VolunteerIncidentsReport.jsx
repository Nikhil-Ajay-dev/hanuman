import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Linking,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FormikProvider, useFormik, FieldArray } from "formik";
import * as Yup from "yup";
import { useSelector, useDispatch } from "react-redux";

import {
  ACCEPTINCIDENT,
  ANIMALINCIDENTREPORTS,
  commonAPICall,
  CONTEXT_HEADING,
  IMG_DOWNLOAD_URL,
  RESOLUTIONTYPES,
} from "../utils/utils";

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

const CATEGORIES = [
  {
    id: 1,
    key: "gajapraja",
    label: "Gajapraja",
    icon: "🐘",
    subtitle: "Elephant related incidents",
    accent: "#1B5E20",
    soft: "#E8F5E9",
  },
  {
    id: 5,
    key: "monkey",
    label: "Monkey Menace",
    icon: "🐒",
    subtitle: "Monkey related incidents",
    accent: "#EF6C00",
    soft: "#FFF3E0",
  },
  {
    id: 6,
    key: "sarpa",
    label: "Sarpa Mithra",
    icon: "🐍",
    subtitle: "Snake related incidents",
    accent: "#2E7D32",
    soft: "#E8F5E9",
  },
  {
    id: 0,
    key: "general",
    label: "General Incidents",
    icon: "⚠️",
    subtitle: "Other wildlife incidents",
    accent: "#C62828",
    soft: "#FDECEA",
  },
];

const { width: SCREEN_W } = Dimensions.get("window");

/* ---------- Helpers ---------- */

const parseJsonSafe = (str) => {
  if (!str) return [];

  try {
    return typeof str === "string" ? JSON.parse(str) : str;
  } catch {
    return [];
  }
};

const formatDate = (dateString) => {
  if (!dateString) return "Not Available";

  try {
    return new Date(dateString).toLocaleString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
};

/* ---------- Reusable UI Components ---------- */

function StatusPill({ text, tone = "warning" }) {
  const map = {
    warning: { bg: "#FFF3E0", fg: GREEN.warning },
    success: { bg: GREEN.soft, fg: GREEN.success },
    danger: { bg: "#FDECEA", fg: GREEN.danger },
    info: { bg: "#E3F2FD", fg: GREEN.blue },
    secondary: { bg: "#ECEFF1", fg: GREEN.muted },
  };

  const c = map[tone] || map.warning;

  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Text style={[styles.pillText, { color: c.fg }]}>{text}</Text>
    </View>
  );
}

function SeverityPill({ severity }) {
  const s = (severity || "").toLowerCase();

  const tone =
    s === "high"
      ? "danger"
      : s === "low"
        ? "success"
        : s === "medium"
          ? "warning"
          : "secondary";

  const label =
    s === "high"
      ? "High"
      : s === "low"
        ? "Low"
        : s === "medium"
          ? "Medium"
          : severity || "N/A";

  return <StatusPill text={label} tone={tone} />;
}

function DetailRow({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={3}>
        {value ?? "—"}
      </Text>
    </View>
  );
}

function PillSelector({ options, value, onChange, error }) {
  return (
    <View>
      <View style={styles.pillRow}>
        {options.map((opt) => {
          const active = value === opt.value;

          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => onChange(opt.value)}
              activeOpacity={0.8}
              style={[
                styles.selectPill,
                active && styles.selectPillActive,
              ]}
            >
              <Text
                style={[
                  styles.selectPillText,
                  active && styles.selectPillTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

/* ==========================================================
   MAIN SCREEN
   ========================================================== */

function VolunteerIncidentsReport({ navigation }) {
  const dispatch = useDispatch();

  const [data, setData] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [row, setRow] = useState({});
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolutionTypes, setResolutionTypes] = useState([]);

  const [detailIncident, setDetailIncident] = useState(null);
  const [photoViewer, setPhotoViewer] = useState(null);

  /* ---------- Redux ---------- */

  const loginstate = useSelector(
    (s) => s.LoginReducer.userId || s.LoginReducer.uuid
  );

  /* ---------- API Endpoint ---------- */

  const endpoint = (id) =>
    `${ANIMALINCIDENTREPORTS}${id}&userId=${loginstate}`;

  /* ---------- Fetch Incidents ---------- */

  const getdetailsVoluntter = async (id, isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await commonAPICall(
        endpoint(id),
        {},
        "get",
        dispatch
      );

      if (response?.status === 200) {
        const result =
          response.data?.Animal_Incident_Report ??
          response.data?.Incident_Report ??
          response.data?.incidents ??
          response.data?.data ??
          [];

        setData(Array.isArray(result) ? result : []);
      } else {
        setData([]);
      }
    } catch (error) {
      console.warn("Incident API Error:", error?.message || error);
      setData([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /* ---------- Resolution Types ---------- */

  const getResolutionTypes = async () => {
    try {
      const response = await commonAPICall(
        RESOLUTIONTYPES,
        {},
        "get",
        dispatch
      );

      if (response?.status === 200) {
        setResolutionTypes(
          response.data?.Resolution_Types || []
        );
      }
    } catch (error) {
      console.warn(
        "Resolution Types Error:",
        error?.message || error
      );
    }
  };

  useEffect(() => {
    getResolutionTypes();
  }, []);

  /* ---------- Category Selection ---------- */

  const openCategory = (category) => {
    setActiveCategory(category);
    setData([]);

    // Pass the selected category ID directly.
    getdetailsVoluntter(category.id);
  };

  const goBackToCategories = () => {
    setActiveCategory(null);
    setData([]);
  };

  /* ---------- Validation ---------- */

  const validationSchema = Yup.object({
    resolutionPhotos: Yup.array()
      .transform((val) => (Array.isArray(val) ? val : []))
      .of(Yup.string().trim().url("Invalid photo url").nullable())
      .test(
        "at-least-one-photo",
        "At least one photo is required",
        (arr) =>
          Array.isArray(arr) &&
          arr.some((x) => (x || "").trim() !== "")
      ),

    rrrtVanDeployed: Yup.string().required("Required"),

    acceptRemarks: Yup.string().required("Required"),

    resolutionType: Yup.string().required("Required"),

    othersResolvedType: Yup.string().test(
      "others-required",
      "Please enter Other Resolution Type",
      function (value) {
        const { resolutionType } = this.parent;

        if (resolutionType === "10") {
          return value && value.trim() !== "";
        }

        return true;
      }
    ),
  });

  /* ---------- Close Resolve Modal ---------- */

  const closeResolveModal = () => {
    setShowResolveModal(false);
    formik.resetForm();
  };

  /* ---------- Submit Resolve ---------- */

  const submitVerification = async (values) => {
    const payload = {
      animalId: row.animal_id,
      incidentRefId: row.incident_ref_id,
      acceptRemarks: values.acceptRemarks,
      rrrtVanDeployed: values.rrrtVanDeployed,
      resolutionPhotos: values.resolutionPhotos,
      resolutionType: values.resolutionType,
    };

    try {
      const response = await commonAPICall(
        ACCEPTINCIDENT,
        payload,
        "post",
        dispatch
      );

      if (response?.status === 200) {
        // Reload the currently selected category.
        getdetailsVoluntter(activeCategory.id);
        closeResolveModal();
      } else {
        Alert.alert("Failed", "Could not save resolution.");
      }
    } catch (error) {
      Alert.alert(
        "Error",
        "Something went wrong. Please try again."
      );
    }
  };

  const formik = useFormik({
    initialValues: {
      animalId: "",
      resolutionType: "",
      othersResolvedType: "",
      incidentRefId: "",
      acceptRemarks: "",
      rrrtVanDeployed: "",
      resolutionPhotos: [""],
    },
    validationSchema,
    onSubmit: submitVerification,
  });

  /* ---------- Accept Incident ---------- */

  const AcceptIncident = (item) => {
    Alert.alert(
      "Are you sure?",
      "Do you want to accept this incident?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Yes, Accept it!",
          onPress: async () => {
            try {
              const response = await commonAPICall(
                ACCEPTINCIDENT,
                {
                  animalId: item.animal_id,
                  incidentRefId: item.incident_ref_id,
                },
                "post",
                dispatch
              );

              if (response?.status === 200) {
                // Reload the currently selected category.
                getdetailsVoluntter(activeCategory.id);
              }
            } catch (error) {
              Alert.alert(
                "Error!",
                "Something went wrong."
              );
            }
          },
        },
      ]
    );
  };

  /* ---------- Modal Handlers ---------- */

  const handleShowResolve = (item) => {
    setRow(item);
    setShowResolveModal(true);
  };

  /* ---------- Photo Viewer ---------- */

  const openPhotoViewer = (list, index = 0) => {
    if (!list?.length) return;

    setPhotoViewer({ list, index });
  };

  /* ---------- Category Renderer ---------- */

  const renderCategory = (item) => (
    <TouchableOpacity
      key={item.key}
      activeOpacity={0.85}
      onPress={() => openCategory(item)}
      style={[
        styles.categoryCard,
        { borderColor: item.accent },
      ]}
    >
      <View
        style={[
          styles.categoryIcon,
          {
            backgroundColor: item.soft,
            borderColor: item.accent,
          },
        ]}
      >
        <Text style={{ fontSize: 26 }}>{item.icon}</Text>
      </View>

      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.categoryTitle,
            { color: item.accent },
          ]}
        >
          {item.label}
        </Text>

        <Text style={styles.categorySub}>
          {item.subtitle}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={20}
        color={item.accent}
      />
    </TouchableOpacity>
  );

  /* ---------- Incident Renderer ---------- */

  const renderIncident = (item, index) => {
    const reportPhotos = parseJsonSafe(item.reportphotos);
    const resolutionPhotos = parseJsonSafe(item.resolutionphotos);

    const isPendingAccept = !item.accepted;
    const needsResolve = item.accepted && !item.is_resolved;
    const isResolved = !!item.is_resolved;

    return (
      <View
        key={`${item.incident_ref_id}-${index}`}
        style={styles.incidentCard}
      >
        <View style={styles.incidentHeader}>
          <View style={{ flex: 1 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
            >
              <View style={styles.refPill}>
                <Text style={styles.refPillText}>
                  {item.incident_ref_id}
                </Text>
              </View>

              <SeverityPill
                severity={item.severity_of_urgency}
              />
            </View>

            <Text style={styles.animalLine}>
              {item.animal_name} · {item.incident_type}
            </Text>

            <Text style={styles.metaSmall}>
              <Ionicons name="calendar-outline" size={11} />{" "}
              {item.incident_date}
              {"  "}
              <Ionicons name="time-outline" size={11} />{" "}
              {item.incident_time}
            </Text>

            <Text style={styles.metaSmall}>
              <Ionicons name="call-outline" size={11} />{" "}
              {item.mobile_no}
            </Text>
          </View>

          <View style={{ alignItems: "flex-end" }}>
            {isResolved ? (
              <StatusPill text="RESOLVED" tone="success" />
            ) : needsResolve ? (
              <StatusPill text="ACCEPTED" tone="info" />
            ) : (
              <StatusPill text="PENDING" tone="warning" />
            )}
          </View>
        </View>

        <View style={styles.addrBlock}>
          <Ionicons
            name="location-outline"
            size={14}
            color={GREEN.muted}
          />

          <Text style={styles.addrText} numberOfLines={2}>
            {item.landmark || item.location_name || "—"}
          </Text>

          {!!item.latitude && !!item.longitude && (
            <TouchableOpacity
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps?q=${item.latitude},${item.longitude}`
                )
              }
            >
              <Text style={styles.mapLink}>Open Map</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.photoRow}>
          <PhotoThumb
            label="Report"
            photos={reportPhotos}
            onPress={() => openPhotoViewer(reportPhotos, 0)}
          />

          <PhotoThumb
            label="Resolution"
            photos={resolutionPhotos}
            onPress={() => openPhotoViewer(resolutionPhotos, 0)}
            emptyText="Pending"
          />
        </View>

        <View style={styles.actionRow}>
          {isPendingAccept && (
            <TouchableOpacity
              style={[
                styles.btn,
                { backgroundColor: GREEN.success },
              ]}
              onPress={() => AcceptIncident(item)}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={16}
                color="#fff"
              />
              <Text style={styles.btnText}>Accept</Text>
            </TouchableOpacity>
          )}

          {needsResolve && (
            <TouchableOpacity
              style={[
                styles.btn,
                { backgroundColor: GREEN.warning },
              ]}
              onPress={() => handleShowResolve(item)}
            >
              <Ionicons
                name="construct-outline"
                size={16}
                color="#fff"
              />
              <Text style={styles.btnText}>Resolve</Text>
            </TouchableOpacity>
          )}

          {isResolved && (
            <TouchableOpacity
              style={[styles.btn, styles.btnOutline]}
              onPress={() => setDetailIncident(item)}
            >
              <Ionicons
                name="eye-outline"
                size={16}
                color={GREEN.leaf}
              />

              <Text
                style={[
                  styles.btnText,
                  { color: GREEN.leaf },
                ]}
              >
                View Details
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  /* ---------- Screen ---------- */

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "left", "right"]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() =>
            activeCategory
              ? goBackToCategories()
              : navigation?.goBack?.()
          }
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color="#fff"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {activeCategory
            ? activeCategory.label
            : "Incidents Report"}
        </Text>

        <View style={{ width: 32 }} />
      </View>

      <View style={styles.ribbon}>
        <Ionicons
          name="information-circle-outline"
          size={16}
          color={GREEN.deep}
        />

        <Text style={styles.ribbonText}>
          {CONTEXT_HEADING}
        </Text>
      </View>

      {!activeCategory && (
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionLabel}>
            Select a category
          </Text>

          {CATEGORIES.map((cat) => renderCategory(cat))}

          <View style={{ height: 30 }} />
        </ScrollView>
      )}

      {activeCategory && (
        <>
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator
                size="large"
                color={GREEN.leaf}
              />
            </View>
          ) : data.length === 0 ? (
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.center}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() =>
                    getdetailsVoluntter(activeCategory.id, true)
                  }
                  colors={[GREEN.leaf]}
                  tintColor={GREEN.leaf}
                />
              }
            >
              <Ionicons
                name="alert-circle-outline"
                size={42}
                color={GREEN.muted}
              />

              <Text style={styles.emptyText}>
                No data found for {activeCategory.label}
              </Text>
            </ScrollView>
          ) : (
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() =>
                    getdetailsVoluntter(activeCategory.id, true)
                  }
                  colors={[GREEN.leaf]}
                  tintColor={GREEN.leaf}
                />
              }
            >
              {data.map((item, index) =>
                renderIncident(item, index)
              )}

              <View style={{ height: 30 }} />
            </ScrollView>
          )}
        </>
      )}

      {/* ---------- RESOLVE MODAL ---------- */}

      <Modal
        visible={showResolveModal}
        animationType="slide"
        transparent
        onRequestClose={closeResolveModal}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.modalSheet}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {CONTEXT_HEADING} — Resolve Incident
              </Text>

              <TouchableOpacity onPress={closeResolveModal}>
                <Ionicons
                  name="close"
                  size={22}
                  color="#fff"
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <FormikProvider value={formik}>
                <Text style={styles.fieldLabel}>
                  Resolution Photos *
                </Text>

                <FieldArray name="resolutionPhotos">
                  {({ push, remove }) => (
                    <View>
                      {formik.values.resolutionPhotos.map(
                        (_, idx) => (
                          <View
                            key={idx}
                            style={styles.photoInputRow}
                          >
                            <TextInput
                              style={[
                                styles.input,
                                { flex: 1 },
                              ]}
                              placeholder={`Photo URL #${idx + 1}`}
                              value={
                                formik.values.resolutionPhotos[idx]
                              }
                              onChangeText={(t) =>
                                formik.setFieldValue(
                                  `resolutionPhotos[${idx}]`,
                                  t
                                )
                              }
                              autoCapitalize="none"
                              autoCorrect={false}
                            />

                            {idx !== 0 && (
                              <TouchableOpacity
                                style={styles.removeBtn}
                                onPress={() => remove(idx)}
                              >
                                <Ionicons
                                  name="trash-outline"
                                  size={16}
                                  color="#fff"
                                />
                              </TouchableOpacity>
                            )}
                          </View>
                        )
                      )}

                      <TouchableOpacity
                        style={styles.addBtn}
                        onPress={() => push("")}
                      >
                        <Ionicons
                          name="add"
                          size={16}
                          color="#fff"
                        />

                        <Text style={styles.addBtnText}>
                          Add Photo URL
                        </Text>
                      </TouchableOpacity>

                      {typeof formik.errors.resolutionPhotos ===
                        "string" &&
                        formik.touched.resolutionPhotos && (
                          <Text style={styles.errorText}>
                            {formik.errors.resolutionPhotos}
                          </Text>
                        )}
                    </View>
                  )}
                </FieldArray>

                <Text style={styles.fieldLabel}>
                  Resolution Type? *
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {resolutionTypes.map((rt) => {
                    const active =
                      formik.values.resolutionType ===
                      String(rt.resolution_type_id);

                    return (
                      <TouchableOpacity
                        key={rt.resolution_type_id}
                        style={[
                          styles.selectPill,
                          active && styles.selectPillActive,
                        ]}
                        onPress={() =>
                          formik.setFieldValue(
                            "resolutionType",
                            String(rt.resolution_type_id)
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.selectPillText,
                            active &&
                              styles.selectPillTextActive,
                          ]}
                        >
                          {rt.resolution_type_name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {formik.touched.resolutionType &&
                  formik.errors.resolutionType && (
                    <Text style={styles.errorText}>
                      {formik.errors.resolutionType}
                    </Text>
                  )}

                {formik.values.resolutionType === "10" && (
                  <>
                    <Text style={styles.fieldLabel}>
                      Other Resolution Type? *
                    </Text>

                    <TextInput
                      style={styles.input}
                      value={formik.values.othersResolvedType}
                      onChangeText={formik.handleChange(
                        "othersResolvedType"
                      )}
                      placeholder="Enter other resolution type"
                    />

                    {formik.errors.othersResolvedType && (
                      <Text style={styles.errorText}>
                        {formik.errors.othersResolvedType}
                      </Text>
                    )}
                  </>
                )}

                <Text style={styles.fieldLabel}>
                  RRRT Van Deployed? *
                </Text>

                <PillSelector
                  options={[
                    { label: "Yes", value: "true" },
                    { label: "No", value: "false" },
                  ]}
                  value={formik.values.rrrtVanDeployed}
                  onChange={(v) =>
                    formik.setFieldValue("rrrtVanDeployed", v)
                  }
                  error={
                    formik.touched.rrrtVanDeployed &&
                    formik.errors.rrrtVanDeployed
                  }
                />

                <Text style={styles.fieldLabel}>
                  Remarks
                </Text>

                <TextInput
                  style={[styles.input, styles.textArea]}
                  multiline
                  numberOfLines={4}
                  value={formik.values.acceptRemarks}
                  onChangeText={(t) =>
                    formik.setFieldValue("acceptRemarks", t)
                  }
                  onBlur={formik.handleBlur("acceptRemarks")}
                  placeholder="Enter remarks"
                />

                {formik.touched.acceptRemarks &&
                  formik.errors.acceptRemarks && (
                    <Text style={styles.errorText}>
                      {formik.errors.acceptRemarks}
                    </Text>
                  )}
              </FormikProvider>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.footerBtn,
                  styles.footerBtnSecondary,
                ]}
                onPress={closeResolveModal}
              >
                <Text style={styles.footerBtnSecondaryText}>
                  Close
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.footerBtn,
                  styles.footerBtnPrimary,
                ]}
                onPress={formik.handleSubmit}
              >
                <Ionicons
                  name="save-outline"
                  size={16}
                  color="#fff"
                />

                <Text style={styles.footerBtnPrimaryText}>
                  Save Verification
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ---------- DETAIL MODAL ---------- */}

      <Modal
        visible={!!detailIncident}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailIncident(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Incident Details
              </Text>

              <TouchableOpacity
                onPress={() => setDetailIncident(null)}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color="#fff"
                />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {detailIncident && (
                <>
                  <View
                    style={{
                      flexDirection: "row",
                      gap: 8,
                      marginBottom: 14,
                    }}
                  >
                    <StatusPill
                      text="Resolved"
                      tone="success"
                    />

                    <SeverityPill
                      severity={
                        detailIncident.severity_of_urgency
                      }
                    />
                  </View>

                  <Text style={styles.sectionTitle}>
                    Incident Timeline
                  </Text>

                  <View style={styles.timelineWrap}>
                    {[
                      {
                        label: "Reported",
                        value: formatDate(
                          detailIncident.reportedat
                        ),
                      },
                      {
                        label: "Accepted",
                        value: formatDate(
                          detailIncident.acceptedat
                        ),
                      },
                      {
                        label: "Resolved",
                        value: formatDate(
                          detailIncident.resolvedat
                        ),
                      },
                    ].map((s, i) => (
                      <View
                        key={i}
                        style={styles.timelineItem}
                      >
                        <View style={styles.timelineDot} />

                        <Text style={styles.timelineLabel}>
                          {s.label}
                        </Text>

                        <Text style={styles.timelineValue}>
                          {s.value}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Basic Information
                    </Text>

                    <DetailRow
                      label="Reference ID"
                      value={detailIncident.incident_ref_id}
                    />

                    <DetailRow
                      label="Resolved By"
                      value={detailIncident.vajraid}
                    />

                    <DetailRow
                      label="Incident Date"
                      value={`${detailIncident.incident_date} at ${detailIncident.incident_time}`}
                    />

                    <DetailRow
                      label="Contact"
                      value={detailIncident.mobile_no}
                    />
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Location Details
                    </Text>

                    <DetailRow
                      label="Location"
                      value={detailIncident.location_name}
                    />

                    <DetailRow
                      label="Landmark"
                      value={detailIncident.landmark}
                    />
                  </View>

                  {!!detailIncident.latitude &&
                    !!detailIncident.longitude && (
                      <TouchableOpacity
                        style={styles.mapCard}
                        onPress={() =>
                          Linking.openURL(
                            `https://www.openstreetmap.org/?mlat=${detailIncident.latitude}&mlon=${detailIncident.longitude}#map=16/${detailIncident.latitude}/${detailIncident.longitude}`
                          )
                        }
                      >
                        <Ionicons
                          name="map-outline"
                          size={22}
                          color={GREEN.leaf}
                        />

                        <View
                          style={{
                            flex: 1,
                            marginLeft: 10,
                          }}
                        >
                          <Text style={styles.mapCardTitle}>
                            Location Map
                          </Text>

                          <Text style={styles.mapCardSub}>
                            {detailIncident.latitude},{" "}
                            {detailIncident.longitude}
                          </Text>
                        </View>

                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={GREEN.leaf}
                        />
                      </TouchableOpacity>
                    )}

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Description
                    </Text>

                    <Text style={styles.desc}>
                      {detailIncident.description ||
                        "No description provided"}
                    </Text>
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Report Photos (
                      {
                        parseJsonSafe(
                          detailIncident.reportphotos
                        ).length
                      }
                      )
                    </Text>

                    <PhotoStrip
                      photos={parseJsonSafe(
                        detailIncident.reportphotos
                      )}
                      onPress={(i) =>
                        openPhotoViewer(
                          parseJsonSafe(
                            detailIncident.reportphotos
                          ),
                          i
                        )
                      }
                    />
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Resolution Photos (
                      {
                        parseJsonSafe(
                          detailIncident.resolutionphotos
                        ).length
                      }
                      )
                    </Text>

                    <PhotoStrip
                      photos={parseJsonSafe(
                        detailIncident.resolutionphotos
                      )}
                      onPress={(i) =>
                        openPhotoViewer(
                          parseJsonSafe(
                            detailIncident.resolutionphotos
                          ),
                          i
                        )
                      }
                    />
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ---------- PHOTO VIEWER ---------- */}

      <Modal
        visible={!!photoViewer}
        animationType="fade"
        transparent
        onRequestClose={() => setPhotoViewer(null)}
      >
        <View style={styles.photoViewerBackdrop}>
          <TouchableOpacity
            style={styles.photoViewerClose}
            onPress={() => setPhotoViewer(null)}
          >
            <Ionicons
              name="close"
              size={26}
              color="#fff"
            />
          </TouchableOpacity>

          {photoViewer && (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{
                x: photoViewer.index * SCREEN_W,
                y: 0,
              }}
            >
              {photoViewer.list.map((p, i) => (
                <View
                  key={i}
                  style={{ width: SCREEN_W }}
                >
                  <Image
                    source={{
                      uri: IMG_DOWNLOAD_URL + p,
                    }}
                    style={{
                      width: SCREEN_W,
                      height: "100%",
                    }}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ---------- Reusable Photo Components ---------- */

function PhotoThumb({
  label,
  photos,
  onPress,
  emptyText = "No Photos",
}) {
  return (
    <TouchableOpacity
      style={styles.photoThumbWrap}
      onPress={onPress}
    >
      <Text style={styles.photoLabel}>{label}</Text>

      {photos.length > 0 ? (
        <Image
          source={{
            uri: IMG_DOWNLOAD_URL + photos[0],
          }}
          style={styles.photoThumb}
        />
      ) : (
        <View
          style={[
            styles.photoThumb,
            styles.photoEmpty,
          ]}
        >
          <Ionicons
            name="image-outline"
            size={20}
            color={GREEN.muted}
          />

          <Text style={styles.photoEmptyText}>
            {emptyText}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

function PhotoStrip({ photos, onPress }) {
  if (!photos.length) {
    return (
      <Text style={styles.mutedText}>
        No photos available
      </Text>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      <View
        style={{
          flexDirection: "row",
          gap: 8,
        }}
      >
        {photos.map((p, i) => (
          <TouchableOpacity
            key={i}
            onPress={() => onPress(i)}
          >
            <Image
              source={{
                uri: IMG_DOWNLOAD_URL + p,
              }}
              style={styles.stripPhoto}
            />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

export default VolunteerIncidentsReport;

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: GREEN.page,
  },

  header: {
    backgroundColor: GREEN.deep,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  backBtn: {
    padding: 6,
  },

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

  ribbonText: {
    color: GREEN.deep,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
  },

  bodyScroll: {
    flex: 1,
    backgroundColor: GREEN.page,
  },

  listContent: {
    padding: 14,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 40,
  },

  emptyText: {
    color: GREEN.muted,
    fontSize: 13,
    fontWeight: "600",
  },

  mutedText: {
    color: GREEN.muted,
    fontSize: 12,
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.muted,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 10,
  },

  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 12,
    gap: 12,
    shadowColor: GREEN.deep,
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 2,
  },

  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },

  categoryTitle: {
    fontSize: 15,
    fontWeight: "800",
  },

  categorySub: {
    fontSize: 11,
    color: GREEN.muted,
    marginTop: 2,
  },

  incidentCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    padding: 12,
    marginBottom: 12,
    shadowColor: GREEN.deep,
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 2,
  },

  incidentHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },

  refPill: {
    backgroundColor: "#E3F2FD",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  refPillText: {
    color: GREEN.blue,
    fontSize: 10,
    fontWeight: "800",
  },

  animalLine: {
    fontSize: 13,
    fontWeight: "800",
    color: GREEN.text,
    marginTop: 6,
  },

  metaSmall: {
    fontSize: 11,
    color: GREEN.muted,
    marginTop: 3,
  },

  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },

  pillText: {
    fontSize: 10,
    fontWeight: "800",
  },

  addrBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    backgroundColor: GREEN.pale,
    padding: 8,
    borderRadius: 8,
  },

  addrText: {
    flex: 1,
    fontSize: 11,
    color: GREEN.text,
  },

  mapLink: {
    fontSize: 11,
    color: GREEN.blue,
    fontWeight: "800",
  },

  photoRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },

  photoThumbWrap: {
    flex: 1,
  },

  photoLabel: {
    fontSize: 10,
    color: GREEN.muted,
    fontWeight: "700",
    marginBottom: 4,
  },

  photoThumb: {
    width: "100%",
    height: 84,
    borderRadius: 8,
    backgroundColor: GREEN.soft,
  },

  photoEmpty: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: GREEN.border,
  },

  photoEmptyText: {
    fontSize: 10,
    color: GREEN.muted,
    marginTop: 2,
  },

  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 12,
    gap: 8,
  },

  btn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },

  btnOutline: {
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: GREEN.leaf,
  },

  btnText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 12,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },

  modalSheet: {
    height: "92%",
    backgroundColor: GREEN.page,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: "hidden",
  },

  modalHeader: {
    backgroundColor: GREEN.deep,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  modalTitle: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },

  modalBody: {
    padding: 14,
    paddingBottom: 30,
  },

  modalFooter: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: GREEN.border,
    backgroundColor: "#fff",
  },

  footerBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },

  footerBtnSecondary: {
    backgroundColor: "#E2E8F0",
  },

  footerBtnSecondaryText: {
    color: GREEN.text,
    fontWeight: "800",
    fontSize: 13,
  },

  footerBtnPrimary: {
    backgroundColor: GREEN.leaf,
  },

  footerBtnPrimaryText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 13,
  },

  fieldLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.text,
    marginBottom: 6,
    marginTop: 14,
  },

  input: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: GREEN.text,
    backgroundColor: "#fff",
  },

  textArea: {
    minHeight: 90,
    textAlignVertical: "top",
  },

  errorText: {
    color: GREEN.danger,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "600",
  },

  photoInputRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },

  removeBtn: {
    width: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GREEN.danger,
  },

  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: GREEN.leaf,
    marginTop: 4,
  },

  addBtnText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 12,
  },

  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  selectPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    backgroundColor: "#fff",
  },

  selectPillActive: {
    backgroundColor: GREEN.leaf,
    borderColor: GREEN.leaf,
  },

  selectPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: GREEN.muted,
  },

  selectPillTextActive: {
    color: "#fff",
  },

  timelineWrap: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 8,
  },

  timelineItem: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: GREEN.border,
  },

  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: GREEN.leaf,
    marginBottom: 6,
  },

  timelineLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.text,
  },

  timelineValue: {
    fontSize: 10,
    color: GREEN.muted,
    textAlign: "center",
    marginTop: 3,
  },

  section: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GREEN.border,
    padding: 12,
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: GREEN.text,
    marginBottom: 8,
  },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E2E8F0",
  },

  detailLabel: {
    color: GREEN.muted,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },

  detailValue: {
    color: GREEN.text,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
  },

  desc: {
    backgroundColor: GREEN.pale,
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
    color: GREEN.text,
    lineHeight: 18,
  },

  stripPhoto: {
    width: 100,
    height: 100,
    borderRadius: 8,
    backgroundColor: GREEN.soft,
  },

  mapCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GREEN.border,
    padding: 12,
    marginBottom: 12,
  },

  mapCardTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.text,
  },

  mapCardSub: {
    fontSize: 10,
    color: GREEN.muted,
    marginTop: 2,
  },

  photoViewerBackdrop: {
    flex: 1,
    backgroundColor: "#000",
  },

  photoViewerClose: {
    position: "absolute",
    top: 44,
    right: 20,
    zIndex: 10,
    padding: 6,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 20,
  },
});