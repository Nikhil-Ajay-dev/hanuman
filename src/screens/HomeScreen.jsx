import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  StatusBar,
  Dimensions,
  BackHandler,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FormikProvider, useFormik, FieldArray } from "formik";
import * as Yup from "yup";
import { useSelector, useDispatch } from "react-redux";

import {
  ACCEPTINCIDENT,
  ANIMALINCIDENTREPORTS,
  CONTEXT_HEADING,
  commonAPICall,
  IMG_DOWNLOAD_URL,
  LOGOUT_END_POINT,
  myAxios,
  RESOLUTIONTYPES,
  SERVICE_AUTH_END_POINT,
  VERIFYVOLUNTEER,
  VOLUNTEERGET,
} from "../utils/utils";
import { logOut, hideModal, hideLoader, hideMessage } from "../actions";

import VolunteerRegistrationVerification from "./VolunteerRegistrationVerification";
import VolunteerIncidentsReport from "./VolunteerIncidentsReport";

/* ---------- Theme ---------- */
const GREEN = {
  deep: "#14532D",
  leaf: "#166534",
  mid: "#22C55E",
  soft: "#DCFCE7",
  pale: "#F0FDF4",
  border: "#BBF7D0",
  text: "#052E16",
  muted: "#4B6355",
  page: "#F6FAF7",
  danger: "#DC2626",
  warning: "#EA580C",
  success: "#16A34A",
  blue: "#2563EB",
  dark: "#0B2E17",
};

const { width } = Dimensions.get("window");

const SERVICES = [
  {
    key: "verification",
    title: "Registration Verification",
    description: "Verify volunteer registrations",
    icon: "shield-checkmark-outline",
    accent: GREEN.deep,
    soft: GREEN.soft,
    border: GREEN.border,
  },
  {
    key: "incidents",
    title: "Incidents Report",
    description: "View and report field incidents",
    icon: "paw-outline",
    accent: GREEN.leaf,
    soft: GREEN.pale,
    border: GREEN.border,
  },
];

const CATEGORIES = [
  { id: 1, key: "gajapraja", label: "Gajapraja",         icon: "🐘", subtitle: "Elephant related incidents", accent: "#1B5E20", soft: "#E8F5E9" },
  { id: 5, key: "monkey",    label: "Monkey Menace",     icon: "🐒", subtitle: "Monkey related incidents",   accent: "#EF6C00", soft: "#FFF3E0" },
  { id: 6, key: "sarpa",     label: "Sarpa Mithra",      icon: "🐍", subtitle: "Snake related incidents",    accent: "#2E7D32", soft: "#E8F5E9" },
  { id: 0, key: "general",   label: "General Incidents", icon: "⚠️", subtitle: "Other wildlife incidents",   accent: "#C62828", soft: "#FDECEA" },
];

/* ---------- Helpers ---------- */
const parseJsonSafe = (str) => {
  if (!str) return [];
  try { return typeof str === "string" ? JSON.parse(str) : str; } catch { return []; }
};

function StatusPill({ text, tone = "warning" }) {
  const map = {
    warning: { bg: "#FFF3E0", fg: GREEN.warning },
    success: { bg: GREEN.soft, fg: GREEN.success },
    danger:  { bg: "#FDECEA", fg: GREEN.danger },
    info:    { bg: "#E3F2FD", fg: GREEN.blue },
  };
  const c = map[tone] || map.warning;
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Text style={[styles.pillText, { color: c.fg }]}>{text}</Text>
    </View>
  );
}

/* ==========================================================
   MAIN
   ========================================================== */
function HomeScreen({ navigation, route }) {
  const dispatch = useDispatch();
  const state = useSelector((s) => s.LoginReducer);
  const {
    username,
    userId,
    roleName,
    roleId,
    parents = [],
    photoPath,
    lastLoginTime,
    lastLogoutTime,
    lastFailureAttemptTime,
    loginLocation,
    activeUsers,
    token,
    uuid,
  } = state;

  /* -------- level state -------- */
  const [level, setLevel] = useState("dashboard");
  const [activeCategory, setActiveCategory] = useState(null);

  /* -------- shell state -------- */
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const [profileMenuVisible, setProfileMenuVisible] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [activeUsersCount, setActiveUsersCount] = useState(Number(activeUsers || 0));
  const [remainingTime, setRemainingTime] = useState(0);

  const intervalRef = useRef(null);
  const FALLBACK_PROFILE =
    "https://cdn-icons-png.flaticon.com/512/149/149071.png";

  const profileSource = useMemo(() => {
    if (photoPath && typeof photoPath === "string") return { uri: photoPath };
    return { uri: FALLBACK_PROFILE };
  }, [photoPath]);

  /* -------- parent filtering -------- */
  const allowedRoutes = useMemo(
    () => ["VolunteerRegistrationVerification", "VolunteerIncidentsReport"],
    []
  );

  const filteredParents = useMemo(() => {
    return (parents || [])
      .map((p) => {
        if (allowedRoutes.includes(p?.targeturl)) return p;
        const kids = (p?.childs || []).filter((c) =>
          allowedRoutes.includes(c?.targeturl_c)
        );
        return kids.length ? { ...p, childs: kids } : null;
      })
      .filter(Boolean);
  }, [parents, allowedRoutes]);

  /* -------- session check -------- */
  const serviceAuthentication = useCallback(async () => {
    try {
      const r = await myAxios.get(SERVICE_AUTH_END_POINT);
      if (r.status === 200) {
        const cnt = parseInt(r?.data?.activeusers?.count || 0, 10);
        setActiveUsersCount(cnt);
        setRemainingTime(parseInt(r.data.remainingSeconds) || 0);
      }
    } catch {}
  }, []);

  const concurrentLoginDetection = useCallback(async () => {
    try {
      const r = await myAxios.get(SERVICE_AUTH_END_POINT);
      if (r.status === 200) {
        setActiveUsersCount(
          parseInt(r?.data?.activeusers?.count || 0, 10)
        );
      }
    } catch {
      navigation?.reset?.({ index: 0, routes: [{ name: "Login" }] });
    }
  }, [navigation]);

  useEffect(() => {
    serviceAuthentication();
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(concurrentLoginDetection, 10000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [serviceAuthentication, concurrentLoginDetection]);

  useEffect(() => {
    dispatch(hideLoader());
    dispatch(hideMessage());
  }, [dispatch]);

  /* -------- logout -------- */
  const handleLogout = async () => {
    try {
      await myAxios.get(
        `${LOGOUT_END_POINT}?uuid=${uuid}&roleName=${roleName}&type=USER`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch {}
    dispatch(logOut());
    setLogoutVisible(false);
    setProfileMenuVisible(false);
    setSidebarVisible(false);
    dispatch(hideModal());
    navigation?.reset?.({ index: 0, routes: [{ name: "Home" }] });
  };

  /* -------- back handling -------- */
  const goBack = useCallback(() => {
    if (level === "incidentsList") { setLevel("incidentsCategories"); setActiveCategory(null); return true; }
    if (level === "incidentsCategories") { setLevel("dashboard"); return true; }
    if (level === "verification") { setLevel("dashboard"); return true; }
    return false;
  }, [level]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (goBack()) return true;
      if (sidebarVisible) { setSidebarVisible(false); return true; }
      if (profileMenuVisible) { setProfileMenuVisible(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [goBack, sidebarVisible, profileMenuVisible]);

  /* -------- title -------- */
  const pageTitle = useMemo(() => {
    if (level === "verification") return "Registration Verification";
    if (level === "incidentsCategories") return "Incidents Report";
    if (level === "incidentsList") return activeCategory?.label || "Incidents";
    return "Home";
  }, [level, activeCategory]);

  const formatSimpleHtmlText = (v) =>
    !v
      ? "-"
      : String(v)
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<\/?[^>]+(>|$)/g, "");

  /* -------- render body per level -------- */
  const renderBody = () => {
    if (level === "verification") {
      return <VolunteerRegistrationVerification navigation={navigation} hideHeader />;
    }
    if (level === "incidentsCategories") {
      return (<VolunteerIncidentsReport navigation={navigation} hideHeader />
      );
    }
    if (level === "incidentsList") {
      return <InlineIncidentList category={activeCategory} />;
    }
    /* dashboard */
    return (
      <>
        <View style={styles.welcomeCard}>
          <View style={styles.welcomeIconWrap}>
            <Ionicons name="shield-checkmark" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.welcomeLabel}>Welcome back</Text>
            <Text style={styles.welcomeSub}>
              {username ? `${username} · ${roleName || "User"}` : "Hanuman · Human & Animal Coexistence"}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Services</Text>

        {SERVICES.map((svc) => (
          <TouchableOpacity
            key={svc.key}
            activeOpacity={0.7}
            onPress={() => setLevel(svc.key === "verification" ? "verification" : "incidentsCategories")}
            style={styles.tile}
          >
            <View style={[styles.tileIcon, { backgroundColor: svc.soft, borderColor: svc.border }]}>
              <Ionicons name={svc.icon} size={26} color={svc.accent} />
            </View>
            <View style={styles.tileTextWrap}>
              <Text style={styles.tileTitle}>{svc.title}</Text>
              <Text style={styles.tileDesc}>{svc.description}</Text>
            </View>
            <View style={styles.tileChevron}>
              <Ionicons name="arrow-forward" size={16} color={svc.accent} />
            </View>
          </TouchableOpacity>
        ))}
      </>
    );
  };

  /* -------- UI -------- */
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar backgroundColor={GREEN.deep} barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => setSidebarVisible(true)}>
            <Ionicons name="menu" size={26} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>HANUMAN</Text>
            <Text style={styles.headerSub}>Human & Animal Coexistence</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.headerRight}
          onPress={() => setProfileMenuVisible((v) => !v)}
        >
          <Image source={profileSource} style={styles.avatar} />
        </TouchableOpacity>
      </View>

      {/* Profile dropdown */}
      {profileMenuVisible && (
        <View style={styles.profileMenu}>
          <TouchableOpacity
            style={styles.profileMenuItem}
            onPress={() => {
              setProfileMenuVisible(false);
              setProfileVisible(true);
            }}
          >
            <Ionicons name="person-circle-outline" size={18} color={GREEN.text} />
            <Text style={styles.profileMenuText}>Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.profileMenuItem}
            onPress={() => {
              setProfileMenuVisible(false);
              setLogoutVisible(true);
            }}
          >
            <Ionicons name="log-out-outline" size={18} color={GREEN.danger} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Back bar */}
      {level !== "dashboard" && (
        <View style={styles.backBar}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack}>
            <Ionicons name="arrow-back" size={16} color="#fff" />
            <Text style={styles.backBtnText}>
              {level === "incidentsList" ? "Back to Categories" : "Back to Home"}
            </Text>
          </TouchableOpacity>
          <Text style={styles.breadcrumb}>{pageTitle}</Text>
        </View>
      )}

      {/* Body */}
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
      >
        {renderBody()}
        <View style={{ height: 30 }} />
      </ScrollView>

      {/* -------- Sidebar drawer -------- */}
      <Modal visible={sidebarVisible} transparent animationType="slide" onRequestClose={() => setSidebarVisible(false)}>
        <View style={styles.sidebarOverlay}>
          <TouchableOpacity style={styles.sidebarBackdrop} activeOpacity={1} onPress={() => setSidebarVisible(false)} />
          <View style={styles.sidebarContainer}>
            <View style={styles.sidebarHeader}>
              <Ionicons name="leaf-outline" size={22} color="#fff" />
              <Text style={styles.sidebarHeaderTitle}>HANUMAN</Text>
              <TouchableOpacity onPress={() => setSidebarVisible(false)}>
                <Ionicons name="close" size={22} color="#fff" />
              </TouchableOpacity>
            </View>

            <View style={styles.sidebarUserInfo}>
              <Image source={profileSource} style={styles.sidebarUserImage} />
              <Text style={styles.sidebarUserName}>{username || "User"}</Text>
              <Text style={styles.sidebarUserRole}>{roleName || "Role"}</Text>
            </View>

            <ScrollView style={styles.sidebarMenu}>
              {SERVICES.map((svc) => (
                <TouchableOpacity
                  key={svc.key}
                  style={styles.sidebarMenuItem}
                  onPress={() => {
                    setSidebarVisible(false);
                    setLevel(svc.key === "verification" ? "verification" : "incidentsCategories");
                  }}
                >
                  <View style={[styles.sidebarMenuIcon, { backgroundColor: svc.accent }]}>
                    <Ionicons name={svc.icon} size={18} color="#fff" />
                  </View>
                  <Text style={styles.sidebarMenuText}>{svc.title}</Text>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>
              ))}
              {filteredParents?.length > 0 &&
                filteredParents.map((p, i) => (
                  <TouchableOpacity
                    key={`fp-${i}`}
                    style={styles.sidebarMenuItem}
                    onPress={() => {
                      setSidebarVisible(false);
                      const routeName = p?.targeturl || p?.childs?.[0]?.targeturl_c;
                      if (routeName === "VolunteerRegistrationVerification") setLevel("verification");
                      else if (routeName === "VolunteerIncidentsReport") setLevel("incidentsCategories");
                    }}
                  >
                    <View style={[styles.sidebarMenuIcon, { backgroundColor: GREEN.leaf }]}>
                      <Ionicons name="grid-outline" size={18} color="#fff" />
                    </View>
                    <Text style={styles.sidebarMenuText} numberOfLines={2}>
                      {p.menuitemname || "Service"}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                  </TouchableOpacity>
                ))}
            </ScrollView>

            <View style={styles.sidebarFooter}>
              <TouchableOpacity
                style={styles.sidebarFooterItem}
                onPress={() => {
                  setSidebarVisible(false);
                  setLogoutVisible(true);
                }}
              >
                <Ionicons name="log-out-outline" size={20} color="#EF9A9A" />
                <Text style={styles.sidebarFooterLogoutText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* -------- Profile modal -------- */}
      <Modal visible={profileVisible} transparent animationType="fade" onRequestClose={() => setProfileVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Profile Details</Text>
            <Image source={profileSource} style={styles.profileModalImage} />
            <Text style={styles.profileText}>USER ID : {userId || "-"}</Text>
            <Text style={styles.profileText}>Name : {username || "-"}</Text>
            <Text style={styles.profileText}>Role : {roleName || "-"}</Text>
            <Text style={styles.profileText}>Last Login : {formatSimpleHtmlText(lastLoginTime)}</Text>
            <Text style={styles.profileText}>Last Logout : {formatSimpleHtmlText(lastLogoutTime)}</Text>
            <Text style={styles.profileText}>Last Failure : {formatSimpleHtmlText(lastFailureAttemptTime)}</Text>
            {!!loginLocation && roleId === 1 && (
              <Text style={styles.profileText}>Location : {loginLocation}</Text>
            )}
            <TouchableOpacity
              style={[styles.modalButton, styles.confirmButton, { marginTop: 14 }]}
              onPress={() => setProfileVisible(false)}
            >
              <Text style={styles.confirmButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* -------- Logout confirm -------- */}
      <Modal visible={logoutVisible} transparent animationType="fade" onRequestClose={() => setLogoutVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Confirm Logout</Text>
            <Text style={styles.modalMessage}>Are you sure you want to logout?</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setLogoutVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleLogout}
              >
                <Text style={styles.confirmButtonText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default HomeScreen;

/* ==========================================================
   INLINE INCIDENT LIST (kept internal — no external file)
   ========================================================== */
function InlineIncidentList({ category }) {
  const loginstate = useSelector((s) => s.LoginReducer.userId);
  const roleName = useSelector((s) => s.LoginReducer.roleName);

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [resolutionTypes, setResolutionTypes] = useState([]);
  const [row, setRow] = useState({});
  const [showResolve, setShowResolve] = useState(false);
  const [detail, setDetail] = useState(null);
  const [photoViewer, setPhotoViewer] = useState(null);

  const endpoint = useCallback(
    (id) =>
      roleName === "FRO"
        ? ANIMALINCIDENTREPORTS + id
        : ANIMALINCIDENTREPORTS + id + "&userId=" + loginstate,
    [roleName, loginstate]
  );

  const getIncidents = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true); else setLoading(true);
      try {
        const r = await commonAPICall(endpoint(category.id), {}, "get");
        if (r?.status === 200) setData(Array.isArray(r.data.Animal_Incident_Report) ? r.data.Animal_Incident_Report : []);
        else setData([]);
      } catch { setData([]); }
      finally { setLoading(false); setRefreshing(false); }
    },
    [category.id, endpoint]
  );

  const getResolutionTypes = useCallback(async () => {
    try {
      const r = await commonAPICall(RESOLUTIONTYPES, {}, "get");
      if (r?.status === 200) setResolutionTypes(r.data.Resolution_Types || []);
    } catch {}
  }, []);

  useEffect(() => { getResolutionTypes(); }, [getResolutionTypes]);
  useEffect(() => { getIncidents(); }, [getIncidents]);

  /* Form */
  const validationSchema = Yup.object({
    resolutionPhotos: Yup.array()
      .transform((v) => (Array.isArray(v) ? v : []))
      .of(Yup.string().trim().url("Invalid url").nullable())
      .test("one", "At least one photo url required",
        (arr) => Array.isArray(arr) && arr.some((x) => (x || "").trim() !== "")),
    rrrtVanDeployed: Yup.string().required("Required"),
    resolutionType: Yup.string().required("Required"),
    acceptRemarks: Yup.string().required("Required"),
    othersResolvedType: Yup.string().test("others", "Required", function (v) {
      if (this.parent.resolutionType === "10") return !!(v && v.trim());
      return true;
    }),
  });

  const submit = async (values) => {
    const payload = {
      animalId: row.animal_id,
      incidentRefId: row.incident_ref_id,
      acceptRemarks: values.acceptRemarks,
      rrrtVanDeployed: values.rrrtVanDeployed,
      resolutionPhotos: values.resolutionPhotos,
      resolutionType: values.resolutionType,
    };
    try {
      const r = await commonAPICall(ACCEPTINCIDENT, payload, "post");
      if (r?.status === 200) { closeResolve(); getIncidents(); }
      else Alert.alert("Failed", "Could not save resolution.");
    } catch { Alert.alert("Error", "Something went wrong."); }
  };

  const formik = useFormik({
    initialValues: { resolutionType: "", othersResolvedType: "", rrrtVanDeployed: "", acceptRemarks: "", resolutionPhotos: [""] },
    validationSchema,
    onSubmit: submit,
  });

  const accept = (item) =>
    Alert.alert("Accept Incident", "Do you want to accept this incident?", [
      { text: "Cancel", style: "cancel" },
      { text: "Accept", onPress: async () => {
          try {
            const r = await commonAPICall(ACCEPTINCIDENT,
              { animalId: item.animal_id, incidentRefId: item.incident_ref_id }, "post");
            if (r?.status === 200) getIncidents();
          } catch { Alert.alert("Error", "Something went wrong."); }
      }},
    ]);

  const closeResolve = () => { setShowResolve(false); formik.resetForm(); };
  const openResolve = (item) => { setRow(item); setShowResolve(true); };
  const openViewer = (list, i = 0) => { if (list?.length) setPhotoViewer({ list, index: i }); };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={GREEN.leaf} /></View>;
  if (data.length === 0) return (
    <View style={styles.center}>
      <Ionicons name="alert-circle-outline" size={42} color={GREEN.muted} />
      <Text style={styles.emptyText}>No incidents for {category.label}</Text>
    </View>
  );

  return (
    <>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => getIncidents(true)} colors={[GREEN.leaf]} tintColor={GREEN.leaf} />}
        showsVerticalScrollIndicator={false}
      >
        {data.map((item, idx) => {
          const reportPhotos = parseJsonSafe(item.reportphotos);
          const resolutionPhotos = parseJsonSafe(item.resolutionphotos);
          const isPendingAccept = !item.accepted;
          const needsResolve = item.accepted && !item.is_resolved;
          const isResolved = !!item.is_resolved;

          return (
            <View key={idx} style={styles.incidentCard}>
              <View style={styles.incidentHeader}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={styles.refPill}><Text style={styles.refPillText}>{item.incident_ref_id}</Text></View>
                    <StatusPill text={item.severity_of_urgency || "N/A"}
                      tone={item.severity_of_urgency?.toLowerCase() === "high" ? "danger"
                        : item.severity_of_urgency?.toLowerCase() === "low" ? "success" : "warning"} />
                  </View>
                  <Text style={styles.animalLine}>{item.animal_name} · {item.incident_type}</Text>
                  <Text style={styles.metaSmall}><Ionicons name="calendar-outline" size={11} /> {item.incident_date} · <Ionicons name="time-outline" size={11} /> {item.incident_time}</Text>
                  <Text style={styles.metaSmall}><Ionicons name="call-outline" size={11} /> {item.mobile_no}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  {isResolved ? <StatusPill text="RESOLVED" tone="success" />
                    : needsResolve ? <StatusPill text="ACCEPTED" tone="info" />
                    : <StatusPill text="PENDING" tone="warning" />}
                </View>
              </View>

              <View style={styles.addrBlock}>
                <Ionicons name="location-outline" size={14} color={GREEN.muted} />
                <Text style={styles.addrText} numberOfLines={2}>{item.landmark || item.location_name || "—"}</Text>
                {!!item.latitude && !!item.longitude && (
                  <TouchableOpacity onPress={() => Linking.openURL(`https://www.google.com/maps?q=${item.latitude},${item.longitude}`)}>
                    <Text style={styles.mapLink}>Open Map</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.photoRow}>
                <PhotoThumb label="Report" photos={reportPhotos} onPress={() => openViewer(reportPhotos, 0)} />
                <PhotoThumb label="Resolution" photos={resolutionPhotos} onPress={() => openViewer(resolutionPhotos, 0)} emptyText="Pending" />
              </View>

              <View style={styles.actionRow}>
                {isPendingAccept && (
                  <TouchableOpacity style={[styles.btn, { backgroundColor: GREEN.success }]} onPress={() => accept(item)}>
                    <Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
                    <Text style={styles.btnText}>Accept</Text>
                  </TouchableOpacity>
                )}
                {needsResolve && (
                  <TouchableOpacity style={[styles.btn, { backgroundColor: GREEN.warning }]} onPress={() => openResolve(item)}>
                    <Ionicons name="construct-outline" size={16} color="#fff" />
                    <Text style={styles.btnText}>Resolve</Text>
                  </TouchableOpacity>
                )}
                {isResolved && (
                  <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => setDetail(item)}>
                    <Ionicons name="eye-outline" size={16} color={GREEN.leaf} />
                    <Text style={[styles.btnText, { color: GREEN.leaf }]}>View Details</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}
        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Resolve modal */}
      <Modal visible={showResolve} animationType="slide" transparent onRequestClose={closeResolve}>
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle} numberOfLines={2}>{CONTEXT_HEADING} — Resolve Incident</Text>
              <TouchableOpacity onPress={closeResolve}><Ionicons name="close" size={22} color="#fff" /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <FormikProvider value={formik}>
                <Text style={styles.fieldLabel}>Resolution Photos *</Text>
                <FieldArray name="resolutionPhotos">
                  {({ push, remove }) => (
                    <View>
                      {formik.values.resolutionPhotos.map((_, idx) => (
                        <View key={idx} style={styles.photoInputRow}>
                          <TextInput
                            style={[styles.input, { flex: 1 }]}
                            placeholder={`Photo URL #${idx + 1}`}
                            value={formik.values.resolutionPhotos[idx]}
                            onChangeText={(t) => formik.setFieldValue(`resolutionPhotos[${idx}]`, t)}
                          />
                          {idx !== 0 && (
                            <TouchableOpacity style={styles.removeBtn} onPress={() => remove(idx)}>
                              <Ionicons name="trash-outline" size={16} color="#fff" />
                            </TouchableOpacity>
                          )}
                        </View>
                      ))}
                      <TouchableOpacity style={styles.addBtn} onPress={() => push("")}>
                        <Ionicons name="add" size={16} color="#fff" />
                        <Text style={styles.addBtnText}>Add Photo URL</Text>
                      </TouchableOpacity>
                      {typeof formik.errors.resolutionPhotos === "string" && formik.touched.resolutionPhotos && (
                        <Text style={styles.errorText}>{formik.errors.resolutionPhotos}</Text>
                      )}
                    </View>
                  )}
                </FieldArray>

                <Text style={styles.fieldLabel}>Resolution Type *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {resolutionTypes.map((rt) => {
                    const active = formik.values.resolutionType === String(rt.resolution_type_id);
                    return (
                      <TouchableOpacity key={rt.resolution_type_id}
                        style={[styles.selectPill, active && styles.selectPillActive]}
                        onPress={() => formik.setFieldValue("resolutionType", String(rt.resolution_type_id))}>
                        <Text style={[styles.selectPillText, active && styles.selectPillTextActive]}>{rt.resolution_type_name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {formik.touched.resolutionType && formik.errors.resolutionType && (
                  <Text style={styles.errorText}>{formik.errors.resolutionType}</Text>
                )}

                {formik.values.resolutionType === "10" && (
                  <>
                    <Text style={styles.fieldLabel}>Other Resolution Type *</Text>
                    <TextInput style={styles.input} value={formik.values.othersResolvedType} onChangeText={formik.handleChange("othersResolvedType")} />
                    {formik.errors.othersResolvedType && <Text style={styles.errorText}>{formik.errors.othersResolvedType}</Text>}
                  </>
                )}

                <Text style={styles.fieldLabel}>RRRT Van Deployed? *</Text>
                <View style={styles.pillRow}>
                  {[{ l: "Yes", v: "true" }, { l: "No", v: "false" }].map((o) => {
                    const active = formik.values.rrrtVanDeployed === o.v;
                    return (
                      <TouchableOpacity key={o.v} style={[styles.selectPill, active && styles.selectPillActive]}
                        onPress={() => formik.setFieldValue("rrrtVanDeployed", o.v)}>
                        <Text style={[styles.selectPillText, active && styles.selectPillTextActive]}>{o.l}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {formik.touched.rrrtVanDeployed && formik.errors.rrrtVanDeployed && (
                  <Text style={styles.errorText}>{formik.errors.rrrtVanDeployed}</Text>
                )}

                <Text style={styles.fieldLabel}>Remarks *</Text>
                <TextInput style={[styles.input, styles.textArea]} multiline numberOfLines={4}
                  value={formik.values.acceptRemarks} onChangeText={formik.handleChange("acceptRemarks")}
                  onBlur={formik.handleBlur("acceptRemarks")} placeholder="Enter remarks" />
                {formik.touched.acceptRemarks && formik.errors.acceptRemarks && (
                  <Text style={styles.errorText}>{formik.errors.acceptRemarks}</Text>
                )}
              </FormikProvider>
            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity style={[styles.footerBtn, styles.footerBtnSecondary]} onPress={closeResolve}>
                <Text style={styles.footerBtnSecondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.footerBtn, styles.footerBtnPrimary]} onPress={formik.handleSubmit}>
                <Ionicons name="save-outline" size={16} color="#fff" />
                <Text style={styles.footerBtnPrimaryText}>Save Resolution</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Detail modal */}
      <Modal visible={!!detail} animationType="slide" transparent onRequestClose={() => setDetail(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle}>Incident Details</Text>
              <TouchableOpacity onPress={() => setDetail(null)}><Ionicons name="close" size={22} color="#fff" /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody}>
              {detail && (
                <>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Basic Information</Text>
                    <Row label="Reference ID" value={detail.incident_ref_id} />
                    <Row label="Resolved By" value={detail.vajraid} />
                    <Row label="Date" value={`${detail.incident_date} ${detail.incident_time}`} />
                    <Row label="Contact" value={detail.mobile_no} />
                  </View>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Location</Text>
                    <Row label="Location" value={detail.location_name} />
                    <Row label="Landmark" value={detail.landmark} />
                  </View>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Description</Text>
                    <Text style={styles.desc}>{detail.description || "No description"}</Text>
                  </View>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Report Photos</Text>
                    <PhotoStrip photos={parseJsonSafe(detail.reportphotos)} onPress={(i) => openViewer(parseJsonSafe(detail.reportphotos), i)} />
                  </View>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Resolution Photos</Text>
                    <PhotoStrip photos={parseJsonSafe(detail.resolutionphotos)} onPress={(i) => openViewer(parseJsonSafe(detail.resolutionphotos), i)} />
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Photo viewer */}
      <Modal visible={!!photoViewer} animationType="fade" transparent onRequestClose={() => setPhotoViewer(null)}>
        <View style={styles.photoViewerBackdrop}>
          <TouchableOpacity style={styles.photoViewerClose} onPress={() => setPhotoViewer(null)}>
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>
          {photoViewer && (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
              {photoViewer.list.map((p, i) => (
                <Image key={i} source={{ uri: IMG_DOWNLOAD_URL + p }} style={{ width, height: "100%" }} resizeMode="contain" />
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </>
  );
}

/* ---------- tiny components ---------- */
function Row({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={2}>{value ?? "—"}</Text>
    </View>
  );
}
function PhotoThumb({ label, photos, onPress, emptyText = "No Photos" }) {
  return (
    <TouchableOpacity style={styles.photoThumbWrap} onPress={onPress}>
      <Text style={styles.photoLabel}>{label}</Text>
      {photos.length > 0 ? (
        <Image source={{ uri: IMG_DOWNLOAD_URL + photos[0] }} style={styles.photoThumb} />
      ) : (
        <View style={[styles.photoThumb, styles.photoEmpty]}>
          <Ionicons name="image-outline" size={20} color={GREEN.muted} />
          <Text style={styles.photoEmptyText}>{emptyText}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}
function PhotoStrip({ photos, onPress }) {
  if (!photos.length) return <Text style={styles.mutedText}>No photos available</Text>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {photos.map((p, i) => (
          <TouchableOpacity key={i} onPress={() => onPress(i)}>
            <Image source={{ uri: IMG_DOWNLOAD_URL + p }} style={styles.stripPhoto} />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: GREEN.deep },

  /* header */
  header: {
    backgroundColor: GREEN.deep,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 64,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  headerTitle: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  headerSub: {
    color: GREEN.border,
    fontSize: 9,
    fontWeight: "700",
    marginTop: 1,
    letterSpacing: 0.4,
    opacity: 0.9,
  },
  headerRight: { padding: 2 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: GREEN.mid,
    backgroundColor: GREEN.leaf,
  },

  /* profile dropdown */
  profileMenu: {
    position: "absolute", top: 64, right: 12, zIndex: 20,
    backgroundColor: "#fff", borderRadius: 14, width: 170,
    elevation: 8, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  profileMenuItem: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  profileMenuText: { color: GREEN.text, fontWeight: "700", fontSize: 13 },
  logoutText: { color: GREEN.danger, fontWeight: "800", fontSize: 13 },

  /* back bar */
  backBar: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: GREEN.border,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: GREEN.deep,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  backBtnText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 0.3,
  },
  breadcrumb: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.muted,
    textTransform: "uppercase",
    letterSpacing: 1,
  },

  /* body */
  body: { flex: 1, backgroundColor: GREEN.page },
  bodyContent: { padding: 16, paddingBottom: 36 },

  /* welcome */
  welcomeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: GREEN.border,
    shadowColor: GREEN.deep,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  welcomeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: GREEN.leaf,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeLabel: {
    color: GREEN.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  welcomeSub: {
    color: GREEN.muted,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 3,
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.muted,
    textTransform: "uppercase",
    letterSpacing: 1.4,
    marginBottom: 12,
    marginTop: 4,
  },

  /* tiles */
  tile: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GREEN.border,
    padding: 16,
    marginBottom: 12,
    gap: 14,
    shadowColor: GREEN.deep,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  tileIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  tileTextWrap: { flex: 1 },
  tileTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: GREEN.text,
    letterSpacing: 0.1,
  },
  tileDesc: {
    fontSize: 11.5,
    color: GREEN.muted,
    marginTop: 4,
    lineHeight: 16,
  },
  tileChevron: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: GREEN.pale,
    alignItems: "center",
    justifyContent: "center",
  },

  /* incident card */
  incidentCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GREEN.border,
    padding: 14,
    marginBottom: 14,
    shadowColor: GREEN.deep,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  incidentHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  refPill: { backgroundColor: "#E3F2FD", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  refPillText: { color: GREEN.blue, fontSize: 10, fontWeight: "800" },
  animalLine: { fontSize: 13, fontWeight: "800", color: GREEN.text, marginTop: 6 },
  metaSmall: { fontSize: 11, color: GREEN.muted, marginTop: 3 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  pillText: { fontSize: 10, fontWeight: "800" },
  addrBlock: {
    flexDirection: "row", alignItems: "center", gap: 6,
    marginTop: 10, backgroundColor: GREEN.pale, padding: 8, borderRadius: 8,
  },
  addrText: { flex: 1, fontSize: 11, color: GREEN.text },
  mapLink: { fontSize: 11, color: GREEN.blue, fontWeight: "800" },
  photoRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  photoThumbWrap: { flex: 1 },
  photoLabel: { fontSize: 10, color: GREEN.muted, fontWeight: "700", marginBottom: 4 },
  photoThumb: {
    width: "100%",
    height: 92,
    borderRadius: 10,
    backgroundColor: GREEN.soft,
  },
  photoEmpty: {
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderStyle: "dashed", borderColor: GREEN.border,
  },
  photoEmptyText: { fontSize: 10, color: GREEN.muted, marginTop: 2 },
  actionRow: { flexDirection: "row", justifyContent: "flex-end", marginTop: 12, gap: 8 },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  btnOutline: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: GREEN.leaf },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 12 },

  /* side bar */
  sidebarOverlay: { flex: 1, flexDirection: "row" },
  sidebarBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sidebarContainer: {
    width: width * 0.78,
    backgroundColor: GREEN.dark,
    height: "100%",
    paddingTop: 20,
    position: "absolute",
    left: 0, top: 0, bottom: 0,
  },
  sidebarHeader: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)",
  },
  sidebarHeaderTitle: { color: "#fff", fontSize: 17, fontWeight: "800", marginLeft: 10, flex: 1 },
  sidebarUserInfo: {
    alignItems: "center",
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  sidebarUserImage: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: GREEN.mid,
  },
  sidebarUserName: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    marginTop: 10,
  },
  sidebarUserRole: {
    color: GREEN.border,
    fontSize: 11,
    marginTop: 3,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    fontWeight: "700",
  },
  sidebarMenu: { flex: 1, paddingTop: 10 },
  sidebarMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  sidebarMenuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  sidebarMenuText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  sidebarFooter: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)", paddingVertical: 12 },
  sidebarFooterItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  sidebarFooterLogoutText: { color: "#EF9A9A", fontSize: 14, fontWeight: "700", marginLeft: 12 },

  /* modals generic */
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" },
  modalContent: {
    backgroundColor: "#fff", borderRadius: 20, padding: 24,
    width: width - 48,
    elevation: 5, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  modalTitle: { fontSize: 18, fontWeight: "800", textAlign: "center", marginBottom: 12, color: GREEN.text },
  modalMessage: { fontSize: 14, color: GREEN.muted, textAlign: "center", marginBottom: 20 },
  modalButtons: { flexDirection: "row", gap: 12 },
  modalButton: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  cancelButton: { backgroundColor: "#E2E8F0" },
  confirmButton: { backgroundColor: GREEN.leaf },
  cancelButtonText: { fontSize: 14, fontWeight: "700", color: GREEN.text },
  confirmButtonText: { fontSize: 14, fontWeight: "800", color: "#fff" },
  profileModalImage: {
    width: 80, height: 80, borderRadius: 40,
    alignSelf: "center", marginBottom: 16,
    borderWidth: 2, borderColor: GREEN.leaf,
  },
  profileText: { fontSize: 13, color: GREEN.text, marginBottom: 6, fontWeight: "600" },

  /* modal sheet (form/details) */
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalSheet: {
    height: "92%", backgroundColor: GREEN.page,
    borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden",
  },
  modalHeader: {
    backgroundColor: GREEN.deep, paddingHorizontal: 16, paddingVertical: 14,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  modalHeaderTitle: { color: "#fff", fontSize: 14, fontWeight: "700", flex: 1 },
  modalBody: { padding: 14, paddingBottom: 30 },
  modalFooter: {
    flexDirection: "row", gap: 10, padding: 14,
    borderTopWidth: 1, borderTopColor: GREEN.border, backgroundColor: "#fff",
  },
  footerBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderRadius: 10 },
  footerBtnSecondary: { backgroundColor: "#E2E8F0" },
  footerBtnSecondaryText: { color: GREEN.text, fontWeight: "800", fontSize: 13 },
  footerBtnPrimary: { backgroundColor: GREEN.leaf },
  footerBtnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 13 },

  /* form */
  fieldLabel: { fontSize: 12, fontWeight: "800", color: GREEN.text, marginBottom: 6, marginTop: 14 },
  input: {
    borderWidth: 1.5, borderColor: GREEN.border, borderRadius: 10,
    padding: 10, fontSize: 13, color: GREEN.text, backgroundColor: "#fff",
  },
  textArea: { minHeight: 90, textAlignVertical: "top" },
  errorText: { color: GREEN.danger, fontSize: 11, marginTop: 4, fontWeight: "600" },
  photoInputRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  removeBtn: { width: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: GREEN.danger },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: GREEN.leaf, marginTop: 4 },
  addBtnText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  selectPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1.5, borderColor: GREEN.border, backgroundColor: "#fff",
  },
  selectPillActive: { backgroundColor: GREEN.leaf, borderColor: GREEN.leaf },
  selectPillText: { fontSize: 12, fontWeight: "700", color: GREEN.muted },
  selectPillTextActive: { color: "#fff" },

  /* detail */
  section: {
    backgroundColor: "#fff", borderRadius: 14, borderWidth: 1,
    borderColor: GREEN.border, padding: 12, marginBottom: 12,
  },
  sectionTitle: { fontSize: 13, fontWeight: "800", color: GREEN.text, marginBottom: 8 },
  detailRow: {
    flexDirection: "row", justifyContent: "space-between", paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E2E8F0",
  },
  detailLabel: { color: GREEN.muted, fontSize: 12, fontWeight: "600", flex: 1 },
  detailValue: { color: GREEN.text, fontSize: 12, fontWeight: "700", flex: 1, textAlign: "right" },
  desc: { backgroundColor: GREEN.pale, padding: 10, borderRadius: 8, fontSize: 12, color: GREEN.text, lineHeight: 18 },
  stripPhoto: { width: 100, height: 100, borderRadius: 8, backgroundColor: GREEN.soft },

  /* photo viewer */
  photoViewerBackdrop: { flex: 1, backgroundColor: "#000" },
  photoViewerClose: {
    position: "absolute", top: 44, right: 20, zIndex: 10,
    padding: 6, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 20,
  },

  /* misc */
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 40 },
  emptyText: { color: GREEN.muted, fontSize: 13, fontWeight: "600" },
  mutedText: { color: GREEN.muted, fontSize: 12 },
});