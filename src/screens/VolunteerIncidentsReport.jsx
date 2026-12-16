import React, { useEffect, useState, useMemo } from "react";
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
import DateTimePicker from "@react-native-community/datetimepicker";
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
import ImageBucketRN from "../utils/ImageBucketRN";

/* ---------- Theme (green shades only — matches HomeScreen base) ---------- */
const GREEN = {
  ink: "#052E16",
  dark: "#0B2E17",
  deep: "#14532D",
  leaf: "#166534",
  strong: "#15803D",
  mid: "#22C55E",
  light: "#4ADE80",
  mint: "#86EFAC",
  border: "#BBF7D0",
  soft: "#DCFCE7",
  pale: "#F0FDF4",
  page: "#F3F8F4",
  text: "#052E16",
  muted: "#4B6355",
  white: "#FFFFFF",
};

const CATEGORIES = [
  {
    id: 1,
    key: "gajapraja",
    label: "Gajapraja",
    icon: "🐘",
    subtitle: "Elephant related incidents",
    accent: GREEN.deep,
    soft: GREEN.soft,
  },
  {
    id: 5,
    key: "monkey",
    label: "Monkey Menace",
    icon: "🐒",
    subtitle: "Monkey related incidents",
    accent: GREEN.strong,
    soft: GREEN.soft,
  },
  {
    id: 6,
    key: "sarpa",
    label: "Sarpa Mithra",
    icon: "🐍",
    subtitle: "Snake related incidents",
    accent: GREEN.leaf,
    soft: GREEN.soft,
  },
  {
    id: 0,
    key: "general",
    label: "General Incidents",
    icon: "⚠️",
    subtitle: "Other wildlife incidents",
    accent: GREEN.mid,
    soft: GREEN.soft,
  },
];

const PAGE_SIZE = 15;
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

const parseIncidentDate = (value) => {
  if (!value) return null;
  const text = String(value).trim();
  const localDate = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (localDate) {
    const [, day, month, year] = localDate;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime())
    ? null
    : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const formatFilterDate = (date) =>
  date
    ? date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "Select date";

const startOfToday = () => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
};

/* ---------- Reusable UI Components ---------- */

function StatusPill({ text, tone = "soft" }) {
  const map = {
    solid: { bg: GREEN.deep, fg: "#fff", border: GREEN.deep },
    mid: { bg: GREEN.strong, fg: "#fff", border: GREEN.strong },
    soft: { bg: GREEN.soft, fg: GREEN.deep, border: GREEN.border },
    outline: { bg: "#fff", fg: GREEN.leaf, border: GREEN.strong },
  };
  const c = map[tone] || map.soft;
  return (
    <View
      style={[styles.pill, { backgroundColor: c.bg, borderColor: c.border }]}
    >
      <Text style={[styles.pillText, { color: c.fg }]}>{text}</Text>
    </View>
  );
}

function SeverityPill({ severity }) {
  const s = (severity || "").toLowerCase();
  const tone =
    s === "high" ? "solid" : s === "medium" ? "mid" : s === "low" ? "soft" : "outline";
  const label =
    s === "high" ? "High" : s === "low" ? "Low" : s === "medium" ? "Medium" : severity || "N/A";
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
              style={[styles.selectPill, active && styles.selectPillActive]}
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
  const [currentPage, setCurrentPage] = useState(1);
  const [fromDate, setFromDate] = useState(null);
  const [toDate, setToDate] = useState(null);
  const [datePickerTarget, setDatePickerTarget] = useState(null);

  const [row, setRow] = useState({});
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolutionTypes, setResolutionTypes] = useState([]);

  const [detailIncident, setDetailIncident] = useState(null);
  const [photoViewer, setPhotoViewer] = useState(null);

  const loginstate = useSelector(
    (s) => s.LoginReducer.userId || s.LoginReducer.uuid,
  );

  const endpoint = (id) => `${ANIMALINCIDENTREPORTS}${id}`;

  const getdetailsVoluntter = async (id, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await commonAPICall(endpoint(id), {}, "get", dispatch);
      if (response?.status === 200) {
        const result =
          response.data?.Animal_Incident_Report ??
          response.data?.Incident_Report ??
          response.data?.incidents ??
          response.data?.data ??
          [];
        setData(Array.isArray(result) ? result : []);
        setCurrentPage(1); // reset to first page on fetch/refresh
      } else {
        setData([]);
        setCurrentPage(1);
      }
    } catch (error) {
      console.warn("Incident API Error:", error?.message || error);
      setData([]);
      setCurrentPage(1);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const getResolutionTypes = async () => {
    try {
      const response = await commonAPICall(
        RESOLUTIONTYPES,
        {},
        "get",
        dispatch,
      );
      if (response?.status === 200) {
        setResolutionTypes(response.data?.Resolution_Types || []);
      }
    } catch (error) {
      console.warn("Resolution Types Error:", error?.message || error);
    }
  };

  useEffect(() => {
    getResolutionTypes();
  }, []);

  /* ---------- Pagination ---------- */
  const filteredData = useMemo(() => {
    const from = fromDate ? new Date(fromDate).setHours(0, 0, 0, 0) : null;
    const to = toDate ? new Date(toDate).setHours(23, 59, 59, 999) : null;
    return data.filter((item) => {
      const incidentDate = parseIncidentDate(item.incident_date);
      if (!incidentDate) return !from && !to;
      const time = incidentDate.getTime();
      return (from === null || time >= from) && (to === null || time <= to);
    });
  }, [data, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / PAGE_SIZE));

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredData.slice(start, start + PAGE_SIZE);
  }, [filteredData, currentPage]);

  const startIndex = filteredData.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(currentPage * PAGE_SIZE, filteredData.length);

  const goToPage = (page) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(clamped);
  };

  /* 3-number window keeps the row compact */
  const pageWindow = useMemo(() => {
    const windowSize = 3;
    if (totalPages <= windowSize) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    let start = Math.max(1, currentPage - Math.floor(windowSize / 2));
    let end = start + windowSize - 1;
    if (end > totalPages) {
      end = totalPages;
      start = end - windowSize + 1;
    }
    const pages = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [currentPage, totalPages]);

  const openCategory = (category) => {
    setActiveCategory(category);
    setData([]);
    setCurrentPage(1);
    setFromDate(null);
    setToDate(null);
    getdetailsVoluntter(category.id);
  };

  const goBackToCategories = () => {
    setActiveCategory(null);
    setData([]);
    setCurrentPage(1);
    setFromDate(null);
    setToDate(null);
    setDatePickerTarget(null);
  };

  const validationSchema = Yup.object({
    resolutionPhotos: Yup.array()
      .transform((val) => (Array.isArray(val) ? val : []))
      .of(Yup.string().trim().url("Invalid photo url").nullable())
      .test(
        "at-least-one-photo",
        "At least one photo is required",
        (arr) => Array.isArray(arr) && arr.some((x) => (x || "").trim() !== ""),
      ),
    rrrtVanDeployed: Yup.string().required("Required"),
    acceptRemarks: Yup.string().required("Required"),
    resolutionType: Yup.string().required("Required"),
    othersResolvedType: Yup.string().test(
      "others-required",
      "Please enter Other Resolution Type",
      function (value) {
        const { resolutionType } = this.parent;
        if (resolutionType === "10") return value && value.trim() !== "";
        return true;
      },
    ),
  });

  const closeResolveModal = () => {
    setShowResolveModal(false);
    formik.resetForm();
  };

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
        dispatch,
      );
      if (response?.status === 200) {
        getdetailsVoluntter(activeCategory.id);
        closeResolveModal();
      } else {
        Alert.alert("Failed", "Could not save resolution.");
      }
    } catch (error) {
      Alert.alert("Error", "Something went wrong. Please try again.");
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

  const AcceptIncident = (item) => {
    Alert.alert("Are you sure?", "Do you want to accept this incident?", [
      { text: "Cancel", style: "cancel" },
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
              dispatch,
            );
            if (response?.status === 200) {
              getdetailsVoluntter(activeCategory.id);
            }
          } catch (error) {
            Alert.alert("Error!", "Something went wrong.");
          }
        },
      },
    ]);
  };

  const handleShowResolve = (item) => {
    setRow(item);
    setShowResolveModal(true);
  };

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
        { backgroundColor: item.soft, borderColor: item.accent + "55" },
      ]}
    >
      <View style={[styles.categoryAccentBar, { backgroundColor: item.accent }]} />
      <View style={styles.categoryIconWrap}>
        <Text style={{ fontSize: 30 }}>{item.icon}</Text>
      </View>
      <Text
        style={[styles.categoryTitle, { color: GREEN.deep }]}
        numberOfLines={1}
      >
        {item.label}
      </Text>
      <Text style={styles.categorySub} numberOfLines={2}>
        {item.subtitle}
      </Text>
      <View style={styles.categoryGo}>
        <Text style={styles.categoryGoText}>View</Text>
        <Ionicons name="arrow-forward" size={12} color={GREEN.deep} />
      </View>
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
      <View key={`${item.incident_ref_id}-${index}`} style={styles.incidentCard}>
        <View style={styles.incidentAccent} />
        <View style={styles.incidentInner}>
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
                  <Text style={styles.refPillText}>{item.incident_ref_id}</Text>
                </View>
                <SeverityPill severity={item.severity_of_urgency} />
              </View>
              <Text style={styles.animalLine}>
                {item.animal_name} · {item.incident_type}
              </Text>
              <Text style={styles.metaSmall}>
                <Ionicons name="calendar-outline" size={11} />{" "}
                {item.incident_date}{"  "}
                <Ionicons name="time-outline" size={11} /> {item.incident_time}
              </Text>
              <Text style={styles.metaSmall}>
                <Ionicons name="call-outline" size={11} /> {item.mobile_no}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              {isResolved ? (
                <StatusPill text="RESOLVED" tone="solid" />
              ) : needsResolve ? (
                <StatusPill text="ACCEPTED" tone="mid" />
              ) : (
                <StatusPill text="PENDING" tone="outline" />
              )}
            </View>
          </View>

          <View style={styles.addrBlock}>
            <Ionicons name="location" size={14} color={GREEN.strong} />
            <Text style={styles.addrText} numberOfLines={2}>
              {item.landmark || item.location_name || "—"}
            </Text>
            {!!item.latitude && !!item.longitude && (
              <TouchableOpacity
                onPress={() =>
                  Linking.openURL(
                    `https://www.google.com/maps?q=${item.latitude},${item.longitude}`,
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
                style={[styles.btn, { backgroundColor: GREEN.strong }]}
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
                style={[styles.btn, { backgroundColor: GREEN.deep }]}
                onPress={() => handleShowResolve(item)}
              >
                <Ionicons name="construct-outline" size={16} color="#fff" />
                <Text style={styles.btnText}>Resolve</Text>
              </TouchableOpacity>
            )}
            {isResolved && (
              <TouchableOpacity
                style={[styles.btn, styles.btnOutline]}
                onPress={() => setDetailIncident(item)}
              >
                <Ionicons name="eye-outline" size={16} color={GREEN.leaf} />
                <Text style={[styles.btnText, { color: GREEN.leaf }]}>
                  View Details
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  /* ---------- Pagination (single row) ---------- */
  const renderPagination = () => {
    if (data.length <= PAGE_SIZE) return null;

    const canPrev = currentPage > 1;
    const canNext = currentPage < totalPages;

    return (
      <View style={styles.paginationWrap}>
        <View style={styles.paginationRow}>
          {/* Prev */}
          <TouchableOpacity
            style={[styles.pageNavBtn, !canPrev && styles.pageNavBtnDisabled]}
            disabled={!canPrev}
            onPress={() => goToPage(currentPage - 1)}
            activeOpacity={0.8}
          >
            <Ionicons
              name="chevron-back"
              size={14}
              color={canPrev ? "#fff" : GREEN.muted}
            />
          </TouchableOpacity>

          {/* Info */}
          <Text style={styles.paginationInfo} numberOfLines={1}>
            {startIndex}–{endIndex} of {filteredData.length}
          </Text>

          {/* Page chips */}
          <View style={styles.pageNumbersRow}>
            {pageWindow[0] > 1 && (
              <>
                <TouchableOpacity
                  style={styles.pageBtn}
                  onPress={() => goToPage(1)}
                >
                  <Text style={styles.pageBtnText}>1</Text>
                </TouchableOpacity>
                {pageWindow[0] > 2 && (
                  <Text style={styles.pageEllipsis}>…</Text>
                )}
              </>
            )}

            {pageWindow.map((p) => {
              const active = p === currentPage;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.pageBtn, active && styles.pageBtnActive]}
                  onPress={() => goToPage(p)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.pageBtnText,
                      active && styles.pageBtnTextActive,
                    ]}
                  >
                    {p}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {pageWindow[pageWindow.length - 1] < totalPages && (
              <>
                {pageWindow[pageWindow.length - 1] < totalPages - 1 && (
                  <Text style={styles.pageEllipsis}>…</Text>
                )}
                <TouchableOpacity
                  style={styles.pageBtn}
                  onPress={() => goToPage(totalPages)}
                >
                  <Text style={styles.pageBtnText}>{totalPages}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Next */}
          <TouchableOpacity
            style={[styles.pageNavBtn, !canNext && styles.pageNavBtnDisabled]}
            disabled={!canNext}
            onPress={() => goToPage(currentPage + 1)}
            activeOpacity={0.8}
          >
            <Ionicons
              name="chevron-forward"
              size={14}
              color={canNext ? "#fff" : GREEN.muted}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  /* ---------- Screen ---------- */
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* ---- CARD-STYLE HEADER ---- */}
      <View style={styles.headerWrap}>
        <View style={styles.headerCard}>
          <View style={styles.headerIconBadge}>
            <Ionicons
              name={activeCategory ? "paw" : "shield-checkmark"}
              size={20}
              color="#fff"
            />
          </View>

          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {activeCategory ? activeCategory.label : "Incidents Report"}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {CONTEXT_HEADING}
            </Text>
          </View>

          {activeCategory ? (
            <TouchableOpacity
              style={styles.headerBackBtn}
              onPress={goBackToCategories}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-back" size={18} color={GREEN.deep} />
            </TouchableOpacity>
          ) : (
            <View style={styles.headerDot} />
          )}
        </View>
      </View>

      {!activeCategory && (
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.sectionRow}>
            <View style={styles.sectionBar} />
            <Text style={styles.sectionLabel}>Select a category</Text>
          </View>

          <View style={styles.categoryGrid}>
            {Array.from({ length: Math.ceil(CATEGORIES.length / 2) }).map(
              (_, r) => {
                const pair = CATEGORIES.slice(r * 2, r * 2 + 2);
                return (
                  <View key={r} style={styles.categoryRow}>
                    {pair.map((cat) => renderCategory(cat))}
                    {pair.length === 1 && <View style={{ flex: 1 }} />}
                  </View>
                );
              },
            )}
          </View>

          <View style={{ height: 30 }} />
        </ScrollView>
      )}

      {activeCategory && (
        <>
          <View style={styles.dateFilterRow}>
            {[
              { label: "From", value: fromDate, target: "from" },
              { label: "To", value: toDate, target: "to" },
            ].map((filter) => (
              <TouchableOpacity
                key={filter.target}
                style={styles.dateFilterButton}
                onPress={() => setDatePickerTarget(filter.target)}
                activeOpacity={0.8}
              >
                <Text style={styles.dateFilterLabel}>{filter.label} date</Text>
                <View style={styles.dateFilterValueRow}>
                  <Ionicons name="calendar-outline" size={15} color={GREEN.leaf} />
                  <Text style={styles.dateFilterValue}>
                    {formatFilterDate(filter.value)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
            {(fromDate || toDate) && (
              <TouchableOpacity
                style={styles.dateFilterClear}
                onPress={() => {
                  setFromDate(null);
                  setToDate(null);
                  setCurrentPage(1);
                }}
                accessibilityLabel="Clear date filters"
              >
                <Ionicons name="close-circle" size={21} color={GREEN.strong} />
              </TouchableOpacity>
            )}
          </View>
          {datePickerTarget && (
            <DateTimePicker
              value={
                datePickerTarget === "from"
                  ? fromDate ||
                    (toDate
                      ? new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate() - 1)
                      : new Date(startOfToday().getTime() - 86400000))
                  : toDate ||
                    (fromDate
                      ? new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate() + 1)
                      : startOfToday())
              }
              mode="date"
              display={Platform.OS === "ios" ? "compact" : "default"}
              maximumDate={
                datePickerTarget === "from"
                  ? toDate
                    ? new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate() - 1)
                    : new Date(startOfToday().getTime() - 86400000)
                  : startOfToday()
              }
              minimumDate={
                datePickerTarget === "to" && fromDate
                  ? new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate() + 1)
                  : undefined
              }
              onChange={(event, selectedDate) => {
                if (event.type === "set" && selectedDate) {
                  if (datePickerTarget === "from") setFromDate(selectedDate);
                  else setToDate(selectedDate);
                  setCurrentPage(1);
                }
                setDatePickerTarget(null);
              }}
            />
          )}
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={GREEN.leaf} />
            </View>
          ) : filteredData.length === 0 ? (
            <ScrollView
              style={styles.body}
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
              <View style={styles.emptyIconWrap}>
                <Ionicons
                  name="alert-circle-outline"
                  size={34}
                  color={GREEN.strong}
                />
              </View>
              <Text style={styles.emptyText}>
                No data found for {activeCategory.label}
              </Text>
            </ScrollView>
          ) : (
            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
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
              {paginatedData.map((item, index) => renderIncident(item, index))}
              {renderPagination()}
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
              <Text style={styles.modalHeaderTitle} numberOfLines={2}>
                {CONTEXT_HEADING} — Resolve Incident
              </Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={closeResolveModal}
              >
                <Ionicons name="close" size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <FormikProvider value={formik}>
                <Text style={styles.fieldLabel}>Resolution Photos *</Text>

                <FieldArray name="resolutionPhotos">
                  {({ remove, push }) => (
                    <View>
                      {formik.values.resolutionPhotos.map((image, index) => (
                        <View key={index} style={styles.photoInputRow}>
                          <TouchableOpacity
                            style={styles.photoBtn}
                            onPress={() =>
                              ImageBucketRN(
                                formik,
                                "APFD/CAMPA/resolution-photos/",
                                `resolutionPhotos[${index}]`,
                                20971520,
                                "all",
                                dispatch,
                              )
                            }
                          >
                            <Ionicons
                              name="image-outline"
                              size={18}
                              color={GREEN.deep}
                            />
                            <Text style={styles.photoBtnText}>
                              {image
                                ? `✎  Change Photo ${index + 1}`
                                : `＋  Pick Photo ${index + 1}`}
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
                      {typeof formik.errors.resolutionPhotos === "string" &&
                        formik.touched.resolutionPhotos && (
                          <Text style={styles.errorText}>
                            {formik.errors.resolutionPhotos}
                          </Text>
                        )}
                    </View>
                  )}
                </FieldArray>

                <Text style={styles.fieldLabel}>Resolution Type? *</Text>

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
                            String(rt.resolution_type_id),
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.selectPillText,
                            active && styles.selectPillTextActive,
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
                      onChangeText={formik.handleChange("othersResolvedType")}
                      placeholder="Enter other resolution type"
                      placeholderTextColor="#7FA68A"
                    />
                    {formik.errors.othersResolvedType && (
                      <Text style={styles.errorText}>
                        {formik.errors.othersResolvedType}
                      </Text>
                    )}
                  </>
                )}

                <Text style={styles.fieldLabel}>RRRT Van Deployed? *</Text>

                <PillSelector
                  options={[
                    { label: "Yes", value: "true" },
                    { label: "No", value: "false" },
                  ]}
                  value={formik.values.rrrtVanDeployed}
                  onChange={(v) => formik.setFieldValue("rrrtVanDeployed", v)}
                  error={
                    formik.touched.rrrtVanDeployed &&
                    formik.errors.rrrtVanDeployed
                  }
                />

                <Text style={styles.fieldLabel}>Remarks</Text>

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
                  placeholderTextColor="#7FA68A"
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
                style={[styles.footerBtn, styles.footerBtnSecondary]}
                onPress={closeResolveModal}
              >
                <Text style={styles.footerBtnSecondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.footerBtn, styles.footerBtnPrimary]}
                onPress={formik.handleSubmit}
              >
                <Ionicons name="save-outline" size={16} color="#fff" />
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
              <Text style={styles.modalHeaderTitle}>Incident Details</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setDetailIncident(null)}
              >
                <Ionicons name="close" size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {detailIncident && (
                <>
                  <View
                    style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}
                  >
                    <StatusPill text="Resolved" tone="solid" />
                    <SeverityPill
                      severity={detailIncident.severity_of_urgency}
                    />
                  </View>

                  <Text style={styles.sectionTitle}>Incident Timeline</Text>

                  <View style={styles.timelineWrap}>
                    {[
                      {
                        label: "Reported",
                        value: formatDate(detailIncident.reportedat),
                      },
                      {
                        label: "Accepted",
                        value: formatDate(detailIncident.acceptedat),
                      },
                      {
                        label: "Resolved",
                        value: formatDate(detailIncident.resolvedat),
                      },
                    ].map((s, i) => (
                      <View key={i} style={styles.timelineItem}>
                        <View style={styles.timelineDot} />
                        <Text style={styles.timelineLabel}>{s.label}</Text>
                        <Text style={styles.timelineValue}>{s.value}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Basic Information</Text>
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
                    <Text style={styles.sectionTitle}>Location Details</Text>
                    <DetailRow
                      label="Location"
                      value={detailIncident.location_name}
                    />
                    <DetailRow
                      label="Landmark"
                      value={detailIncident.landmark}
                    />
                  </View>

                  {!!detailIncident.latitude && !!detailIncident.longitude && (
                    <TouchableOpacity
                      style={styles.mapCard}
                      onPress={() =>
                        Linking.openURL(
                          `https://www.openstreetmap.org/?mlat=${detailIncident.latitude}&mlon=${detailIncident.longitude}#map=16/${detailIncident.latitude}/${detailIncident.longitude}`,
                        )
                      }
                    >
                      <Ionicons
                        name="map-outline"
                        size={22}
                        color={GREEN.leaf}
                      />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.mapCardTitle}>Location Map</Text>
                        <Text style={styles.mapCardSub}>
                          {detailIncident.latitude}, {detailIncident.longitude}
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
                    <Text style={styles.sectionTitle}>Description</Text>
                    <Text style={styles.desc}>
                      {detailIncident.description || "No description provided"}
                    </Text>
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Report Photos (
                      {parseJsonSafe(detailIncident.reportphotos).length})
                    </Text>
                    <PhotoStrip
                      photos={parseJsonSafe(detailIncident.reportphotos)}
                      onPress={(i) =>
                        openPhotoViewer(
                          parseJsonSafe(detailIncident.reportphotos),
                          i,
                        )
                      }
                    />
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      Resolution Photos (
                      {parseJsonSafe(detailIncident.resolutionphotos).length})
                    </Text>
                    <PhotoStrip
                      photos={parseJsonSafe(detailIncident.resolutionphotos)}
                      onPress={(i) =>
                        openPhotoViewer(
                          parseJsonSafe(detailIncident.resolutionphotos),
                          i,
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
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>

          {photoViewer && (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: photoViewer.index * SCREEN_W, y: 0 }}
            >
              {photoViewer.list.map((p, i) => (
                <View key={i} style={{ width: SCREEN_W }}>
                  <Image
                    source={{ uri: p }}
                    style={{ width: SCREEN_W, height: "100%" }}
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
function PhotoThumb({ label, photos, onPress, emptyText = "No Photos" }) {
  return (
    <TouchableOpacity style={styles.photoThumbWrap} onPress={onPress}>
      <Text style={styles.photoLabel}>{label}</Text>
      {photos.length > 0 ? (
        <Image source={{ uri: photos[0] }} style={styles.photoThumb} />
      ) : (
        <View style={[styles.photoThumb, styles.photoEmpty]}>
          <Ionicons name="image-outline" size={20} color={GREEN.strong} />
          <Text style={styles.photoEmptyText}>{emptyText}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

function PhotoStrip({ photos, onPress }) {
  if (!photos.length)
    return <Text style={styles.mutedText}>No photos available</Text>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {photos.map((p, i) => (
          <TouchableOpacity key={i} onPress={() => onPress(i)}>
            <Image source={{ uri: p }} style={styles.stripPhoto} />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

export default VolunteerIncidentsReport;

/* ---------- Styles ---------- */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: GREEN.page },

  /* ========= HEADER ========= */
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
    backgroundColor: GREEN.strong,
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
  headerBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: GREEN.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  headerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: GREEN.light,
    marginRight: 4,
  },

  /* body */
  body: { flex: 1, backgroundColor: GREEN.page },
  bodyContent: { padding: 16, paddingBottom: 36 },
  dateFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  dateFilterButton: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: GREEN.border,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dateFilterLabel: { fontSize: 10, color: GREEN.muted, fontWeight: "700" },
  dateFilterValueRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 3 },
  dateFilterValue: { fontSize: 12, color: GREEN.deep, fontWeight: "700" },
  dateFilterClear: { padding: 3 },

  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
    backgroundColor: GREEN.mid,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.leaf,
    textTransform: "uppercase",
    letterSpacing: 1.4,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 40,
  },
  emptyIconWrap: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: GREEN.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: { color: GREEN.muted, fontSize: 13, fontWeight: "700" },
  mutedText: { color: GREEN.muted, fontSize: 12 },

  /* category grid */
  categoryGrid: { rowGap: 12 },
  categoryRow: { flexDirection: "row", gap: 12 },
  categoryCard: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 22,
    overflow: "hidden",
    shadowColor: GREEN.dark,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  categoryAccentBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 6,
  },
  categoryIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderWidth: 1.5,
    borderColor: GREEN.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  categoryTitle: { fontSize: 16, fontWeight: "800" },
  categorySub: {
    fontSize: 11.5,
    color: GREEN.muted,
    marginTop: 4,
    lineHeight: 16,
    fontWeight: "500",
    minHeight: 32,
  },
  categoryGo: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 10,
    backgroundColor: "#fff",
  },
  categoryGoText: { color: GREEN.deep, fontSize: 11, fontWeight: "800" },

  /* incident card */
  incidentCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GREEN.border,
    marginBottom: 14,
    overflow: "hidden",
    shadowColor: GREEN.dark,
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  incidentAccent: { width: 5, backgroundColor: GREEN.strong },
  incidentInner: { flex: 1, padding: 14 },
  incidentHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  refPill: {
    backgroundColor: GREEN.soft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  refPillText: { color: GREEN.deep, fontSize: 10, fontWeight: "800" },
  animalLine: {
    fontSize: 14,
    fontWeight: "800",
    color: GREEN.text,
    marginTop: 8,
  },
  metaSmall: { fontSize: 11, color: GREEN.muted, marginTop: 3 },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },
  pillText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },

  addrBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    backgroundColor: GREEN.pale,
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: GREEN.soft,
  },
  addrText: { flex: 1, fontSize: 11, color: GREEN.text },
  mapLink: { fontSize: 11, color: GREEN.strong, fontWeight: "800" },

  photoRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  photoThumbWrap: { flex: 1 },
  photoLabel: {
    fontSize: 10,
    color: GREEN.muted,
    fontWeight: "700",
    marginBottom: 4,
  },
  photoThumb: {
    width: "100%",
    height: 92,
    borderRadius: 12,
    backgroundColor: GREEN.soft,
  },
  photoEmpty: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: GREEN.mint,
    backgroundColor: GREEN.pale,
  },
  photoEmptyText: { fontSize: 10, color: GREEN.muted, marginTop: 2 },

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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  btnOutline: {
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: GREEN.strong,
  },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 12 },

  /* ========= PAGINATION (single row) ========= */
  paginationWrap: {
    marginTop: 6,
    marginBottom: 4,
  },
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  paginationInfo: {
    fontSize: 10,
    fontWeight: "700",
    color: GREEN.muted,
    letterSpacing: 0.1,
    flexShrink: 1,
  },
  pageNumbersRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    flex: 1,
  },
  pageNavBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: GREEN.strong,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: GREEN.ink,
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  pageNavBtnDisabled: {
    backgroundColor: "#E2E8F0",
    shadowOpacity: 0,
    elevation: 0,
  },
  pageNavText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
  },
  pageBtn: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  pageBtnActive: {
    backgroundColor: GREEN.deep,
    borderColor: GREEN.deep,
    shadowColor: GREEN.ink,
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pageBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.deep,
  },
  pageBtnTextActive: { color: "#fff" },
  pageEllipsis: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.muted,
    paddingHorizontal: 1,
  },

  /* modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5,46,22,0.5)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    height: "92%",
    backgroundColor: GREEN.page,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: "hidden",
  },
  modalHeader: {
    backgroundColor: GREEN.deep,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  modalHeaderTitle: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    flex: 1,
  },
  modalClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalBody: { padding: 14, paddingBottom: 30 },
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
    paddingVertical: 13,
    borderRadius: 14,
  },
  footerBtnSecondary: { backgroundColor: GREEN.soft },
  footerBtnSecondaryText: {
    color: GREEN.deep,
    fontWeight: "800",
    fontSize: 13,
  },
  footerBtnPrimary: { backgroundColor: GREEN.deep },
  footerBtnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 13 },

  /* form */
  fieldLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.deep,
    marginBottom: 6,
    marginTop: 14,
  },
  input: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    padding: 11,
    fontSize: 13,
    color: GREEN.text,
    backgroundColor: "#fff",
  },
  textArea: { minHeight: 90, textAlignVertical: "top" },
  errorText: {
    color: GREEN.deep,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "800",
  },
  photoInputRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  removeBtn: {
    width: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GREEN.leaf,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: GREEN.strong,
    marginTop: 4,
  },
  addBtnText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  selectPill: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    backgroundColor: "#fff",
  },
  selectPillActive: { backgroundColor: GREEN.deep, borderColor: GREEN.deep },
  selectPillText: { fontSize: 12, fontWeight: "700", color: GREEN.muted },
  selectPillTextActive: { color: "#fff" },

  /* detail */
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
    borderRadius: 14,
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
  timelineLabel: { fontSize: 11, fontWeight: "800", color: GREEN.text },
  timelineValue: {
    fontSize: 10,
    color: GREEN.muted,
    textAlign: "center",
    marginTop: 3,
  },

  section: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GREEN.border,
    padding: 14,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: GREEN.deep,
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: GREEN.border,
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
    borderRadius: 10,
    fontSize: 12,
    color: GREEN.text,
    lineHeight: 18,
  },
  stripPhoto: {
    width: 100,
    height: 100,
    borderRadius: 12,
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
  mapCardTitle: { fontSize: 12, fontWeight: "800", color: GREEN.text },
  mapCardSub: { fontSize: 10, color: GREEN.muted, marginTop: 2 },

  /* photo viewer */
  photoViewerBackdrop: { flex: 1, backgroundColor: "#000" },
  photoViewerClose: {
    position: "absolute",
    top: 44,
    right: 20,
    zIndex: 10,
    padding: 6,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 20,
  },

  /* photo picker */
  photoBtn: {
    backgroundColor: GREEN.soft,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  photoBtnText: {
    color: GREEN.deep,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 2,
  },
  photoPreview: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: GREEN.soft,
  },
});
