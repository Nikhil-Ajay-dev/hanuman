import React, { useEffect, useMemo, useState } from "react";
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
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useDispatch } from "react-redux";
import { Picker } from "@react-native-picker/picker";

import {
  ASSIGNFRO,
  commonAPICall,
  CONTEXT_HEADING,
  CREATEWILDANIMALDEPREDATIONINCIDENTDETAILS,
  SUBMITDECISION,
} from "../utils/utils";
import { getRangeData } from "../utils/CommonFunctions";
// import { getRangeData } from "../CommonUtilis/CommonFunctions";
// import { ASSIGNFRO } from "../utils/utils";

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
  info: "#0277BD",
};

const { width: SCREEN_W } = Dimensions.get("window");

/* ============================================================
   CONSTANTS
   ============================================================ */
const STATUS = {
  PENDING_ASSIGN: 0,
  PENDING_DFO_DECISION: 3,
};

const FRO_PENDING_STATUS_IDS = [1, 2];

const TABS = [
  {
    id: "pending_assign",
    label: "Pending to Assign FRO",
    shortLabel: "Pending Assign",
    icon: "person-add-outline",
    headerBg: "#FFC107",
    headerColor: "#000",
    match: (row) => Number(row.status_id) === STATUS.PENDING_ASSIGN,
  },
  {
    id: "pending_fro",
    label: "Assigned to FRO",
    shortLabel: "At FRO",
    icon: "time-outline",
    headerBg: "#0DCAF0",
    headerColor: "#000",
    match: (row) => FRO_PENDING_STATUS_IDS.includes(Number(row.status_id)),
  },
  {
    id: "pending_dfo",
    label: "Pending at DFO",
    shortLabel: "At DFO",
    icon: "gavel-outline",
    headerBg: "#0D6EFD",
    headerColor: "#fff",
    match: (row) => Number(row.status_id) === STATUS.PENDING_DFO_DECISION,
  },
  {
    id: "completed",
    label: "Completed",
    shortLabel: "Completed",
    icon: "checkmark-circle-outline",
    headerBg: "#198754",
    headerColor: "#fff",
    match: (row) => {
      const s = Number(row.status_id);
      return (
        s !== STATUS.PENDING_ASSIGN &&
        s !== STATUS.PENDING_DFO_DECISION &&
        !FRO_PENDING_STATUS_IDS.includes(s)
      );
    },
  },
];

const HIDDEN_FIELDS = new Set([
  "wild_animal_depredation_incident_id",
  "wildAnimalDepredationIncidentId",
  "migrated",
]);

const HIDDEN_ID_FIELDS = new Set([
  "wild_animal_id",
  "cattle_type_id",
  "crop_type_id",
  "incident_type_id",
  "incident_location_type_id",
  "offence_location_type_id",
  "district_id",
  "mandal_id",
  "village_id",
  "state_id",
]);

const JSON_ARRAY_FIELDS = new Set([
  "inspection_officers",
  "inspection_photos",
  "incident_photos",
]);

const URL_FIELDS = new Set([
  "applicant_photo",
  "aadhaar_copy",
  "panchanama_report",
  "postmortem_report",
  "doctor_certificate",
  "tahsildar_certificate",
  "agriculture_horticulture_certificate",
  "family_member_certificate",
  "field_inspection_report",
]);

const isHiddenField = (key) =>
  HIDDEN_FIELDS.has(key) ||
  HIDDEN_ID_FIELDS.has(key) ||
  /_id$/i.test(key);

/* ============================================================
   HELPERS
   ============================================================ */
const prettyLabel = (key) =>
  key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const isUrl = (val) =>
  typeof val === "string" &&
  (val.startsWith("http://") || val.startsWith("https://"));

const isImageUrl = (val) =>
  isUrl(val) && /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test(val);

const tryParseJson = (val) => {
  if (typeof val !== "string") return null;
  const t = val.trim();
  if (!/^[\[{]/.test(t)) return null;
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
};

const formatCurrency = (v) => {
  const n = Number(v);
  if (isNaN(n)) return "";
  return n.toLocaleString("en-IN");
};

/* ============================================================
   MAIN COMPONENT
   ============================================================ */
function DFOCompensation({ navigation }) {
  const dispatch = useDispatch();

  const [data, setData] = useState([]);
  const [ranges, setRanges] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("pending_assign");
  const [showView, setShowView] = useState(false);
  const [viewRow, setViewRow] = useState(null);

  const [selectedFro, setSelectedFro] = useState({});
  const [dfoInitialRemarks, setDfoInitialRemarks] = useState({});
  const [assignErrors, setAssignErrors] = useState({});

  const [dfoDecision, setDfoDecision] = useState({});
  const [sanctionedAmount, setSanctionedAmount] = useState({});
  const [finalRemarks, setFinalRemarks] = useState({});
  const [decisionErrors, setDecisionErrors] = useState({});

  const [globalSearch, setGlobalSearch] = useState("");

  /* ------- Data fetch ------- */
  async function GetData() {
    try {
      setLoading(true);
      const res = await commonAPICall(
        CREATEWILDANIMALDEPREDATIONINCIDENTDETAILS,
        {},
        "get",
        dispatch
      );
      if (res.status === 200) {
        setData(res.data.WildAnimalDepredationIncidentDetails || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    GetData();
    getRangeData(setRanges, dispatch);
  }, []);

  /* ------- Handlers ------- */
  const handleFroChange = (rowId, value) => {
    setSelectedFro((p) => ({ ...p, [rowId]: value }));
    setAssignErrors((p) => ({ ...p, [rowId]: {} }));
  };
  const handleRemarksChange = (rowId, value) => {
    setDfoInitialRemarks((p) => ({ ...p, [rowId]: value }));
    setAssignErrors((p) => ({ ...p, [rowId]: {} }));
  };
  const handleDecisionChange = (rowId, value) => {
    setDfoDecision((p) => ({ ...p, [rowId]: value }));
    if (value !== "APPROVED") {
      setSanctionedAmount((p) => {
        const c = { ...p };
        delete c[rowId];
        return c;
      });
    }
    setDecisionErrors((p) => ({ ...p, [rowId]: {} }));
  };
  const handleAmountChange = (rowId, value) => {
    setSanctionedAmount((p) => ({ ...p, [rowId]: value }));
    setDecisionErrors((p) => ({ ...p, [rowId]: {} }));
  };
  const handleFinalRemarksChange = (rowId, value) => {
    setFinalRemarks((p) => ({ ...p, [rowId]: value }));
    setDecisionErrors((p) => ({ ...p, [rowId]: {} }));
  };

  const clearRowState = (rowId) => {
    const cleanup = (setter) =>
      setter((p) => {
        const c = { ...p };
        delete c[rowId];
        return c;
      });
    cleanup(setSelectedFro);
    cleanup(setDfoInitialRemarks);
    cleanup(setAssignErrors);
    cleanup(setDfoDecision);
    cleanup(setSanctionedAmount);
    cleanup(setFinalRemarks);
    cleanup(setDecisionErrors);
  };

  /* ------- Validation & submit ------- */
  const validateAssignRow = (rowId) => {
    const e = {};
    if (!selectedFro[rowId]) e.assignedFroUserId = "Please select an FRO";
    const text = (dfoInitialRemarks[rowId] || "").trim();
    if (!text) e.dfoInitialRemarks = "Remarks are required";
    else if (text.length < 5)
      e.dfoInitialRemarks = "Must be at least 5 characters";
    else if (text.length > 500) e.dfoInitialRemarks = "Max 500 characters";
    return e;
  };

  async function HandleAssignSubmit(rowId, row) {
    const rowErrors = validateAssignRow(rowId);
    if (Object.keys(rowErrors).length > 0) {
      setAssignErrors((p) => ({ ...p, [rowId]: rowErrors }));
      return;
    }
    const payload = {
      wildAnimalDepredationIncidentId:
        row.wildAnimalDepredationIncidentId ??
        row.wild_animal_depredation_incident_id,
      assignedFroUserId: selectedFro[rowId],
      dfoInitialRemarks: dfoInitialRemarks[rowId].trim(),
    };
    const res = await commonAPICall(ASSIGNFRO, payload, "post", dispatch);
    if (res.status === 200) {
      clearRowState(rowId);
      GetData();
      Alert.alert("Success", "Assigned to FRO successfully.");
    }
  }

  const validateDecisionRow = (rowId) => {
    const e = {};
    const decision = dfoDecision[rowId];
    if (!decision) e.dfoDecision = "Please select a decision";
    if (decision === "APPROVED") {
      const amt = sanctionedAmount[rowId];
      if (amt === "" || amt === undefined || amt === null)
        e.sanctionedAmount = "Sanctioned amount is required";
      else if (isNaN(Number(amt))) e.sanctionedAmount = "Must be a number";
      else if (Number(amt) < 0) e.sanctionedAmount = "Cannot be negative";
    }
    const text = (finalRemarks[rowId] || "").trim();
    if (!text) e.finalRemarks = "Final remarks are required";
    else if (text.length < 5) e.finalRemarks = "Must be at least 5 characters";
    else if (text.length > 500) e.finalRemarks = "Max 500 characters";
    return e;
  };

  async function HandleDecisionSubmit(rowId, row) {
    const rowErrors = validateDecisionRow(rowId);
    if (Object.keys(rowErrors).length > 0) {
      setDecisionErrors((p) => ({ ...p, [rowId]: rowErrors }));
      return;
    }
    const isApproved = dfoDecision[rowId] === "APPROVED";
    const payload = {
      wildAnimalDepredationIncidentId:
        row.wildAnimalDepredationIncidentId ??
        row.wild_animal_depredation_incident_id,
      dfoDecision: dfoDecision[rowId],
      sanctionedAmount: isApproved ? Number(sanctionedAmount[rowId]) : 0,
      dfoFinalRemarks: finalRemarks[rowId].trim(),
    };
    const res = await commonAPICall(SUBMITDECISION, payload, "post", dispatch);
    if (res.status === 200) {
      clearRowState(rowId);
      GetData();
      if (res.data.dfoDecision === "APPROVED") {
        Alert.alert(
          "Approved",
          "Request APPROVED. You will now be taken to the CFMS portal.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open CFMS",
              onPress: () => Linking.openURL("https://cfms.ap.gov.in/"),
            },
          ]
        );
      } else {
        Alert.alert(
          "Not Approved",
          "The DFO decision is not approved. Please check the details."
        );
      }
    }
  }

  /* ------- Tab + search ------- */
  const tabScopedData = useMemo(() => {
    const tab = TABS.find((t) => t.id === activeTab) || TABS[0];
    if (!data || data.length === 0) return [];
    return data.filter((row) => tab.match(row));
  }, [data, activeTab]);

  const tabCounts = useMemo(() => {
    const counts = {};
    TABS.forEach((t) => {
      counts[t.id] = data.filter((row) => t.match(row)).length;
    });
    return counts;
  }, [data]);

  const filteredData = useMemo(() => {
    if (!tabScopedData || tabScopedData.length === 0) return [];
    const gs = globalSearch.trim().toLowerCase();
    if (!gs) return tabScopedData;
    return tabScopedData.filter((row) => {
      const hay = [
        row.applicant_full_name,
        row.aadhaar_no,
        row.primary_mobile_no,
        row.incident_type_name,
        row.incident_date,
        row.application_no,
        row.status_name,
        row.district_name,
        row.mandal_name,
        row.village_name,
        row.wild_animal_name,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" | ");
      return hay.includes(gs);
    });
  }, [tabScopedData, globalSearch]);

  /* ------- Row helpers ------- */
  const rowIdOf = (row, index) =>
    row.wildAnimalDepredationIncidentId ??
    row.wild_animal_depredation_incident_id ??
    index;

  const incidentTypeColor = (t) => {
    switch (t) {
      case "Human Death":
        return GREEN.danger;
      case "Human Injury":
        return GREEN.warning;
      case "Cattle Kill":
        return GREEN.info;
      case "Crop Damage":
        return GREEN.success;
      default:
        return "#6C757D";
    }
  };

  /* ============================================================
     RENDER
     ============================================================ */
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* ---- Header ---- */}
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
              DFO Compensation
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
        {/* ---- Tabs ---- */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: active ? tab.headerBg : "#F1F3F5",
                    borderColor: active ? tab.headerBg : "#DEE2E6",
                  },
                  active && styles.tabBtnActive,
                ]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Ionicons
                  name={tab.icon}
                  size={14}
                  color={active ? tab.headerColor : "#495057"}
                />
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? tab.headerColor : "#495057" },
                    active && { fontWeight: "900" },
                  ]}
                >
                  {tab.shortLabel}
                </Text>
                <View
                  style={[
                    styles.tabBadge,
                    {
                      backgroundColor: active ? "#fff" : "#DEE2E6",
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "800",
                      color: active ? "#000" : "#495057",
                    }}
                  >
                    {tabCounts[tab.id] ?? 0}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ---- Search ---- */}
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={GREEN.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search name, aadhaar, mobile, village..."
            placeholderTextColor={GREEN.muted}
            value={globalSearch}
            onChangeText={setGlobalSearch}
          />
          {globalSearch ? (
            <TouchableOpacity onPress={() => setGlobalSearch("")}>
              <Ionicons name="close-circle" size={16} color={GREEN.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={styles.showingText}>
          Showing <Text style={{ fontWeight: "900" }}>{filteredData.length}</Text>{" "}
          of <Text style={{ fontWeight: "900" }}>{tabScopedData.length}</Text>
        </Text>

        {/* ---- Loading ---- */}
        {loading ? (
          <View style={styles.loadingBlock}>
            <ActivityIndicator size="large" color={GREEN.leaf} />
            <Text style={{ marginTop: 8, color: GREEN.muted }}>
              Loading incidents…
            </Text>
          </View>
        ) : filteredData.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Ionicons
              name="file-tray-outline"
              size={40}
              color={GREEN.muted}
            />
            <Text style={{ color: GREEN.muted, marginTop: 8 }}>
              No records match your search
            </Text>
          </View>
        ) : (
          filteredData.map((row, index) => {
            const rowId = rowIdOf(row, index);
            const aErr = assignErrors[rowId] || {};
            const dErr = decisionErrors[rowId] || {};
            const isAssignable =
              Number(row.status_id) === STATUS.PENDING_ASSIGN;
            const isDecidable =
              Number(row.status_id) === STATUS.PENDING_DFO_DECISION;

            return (
              <View key={rowId} style={styles.rowCard}>
                {/* Row header */}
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
                  <TouchableOpacity
                    style={styles.rowViewBtn}
                    onPress={() => {
                      setViewRow(row);
                      setShowView(true);
                    }}
                  >
                    <Ionicons name="eye-outline" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>

                {/* Badges */}
                <View style={styles.rowBadgeRow}>
                  {row.incident_type_name && (
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: incidentTypeColor(
                            row.incident_type_name
                          ),
                        },
                      ]}
                    >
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
                  {row.application_no && (
                    <View style={[styles.badge, { backgroundColor: GREEN.deep }]}>
                      <Text style={styles.badgeText}>{row.application_no}</Text>
                    </View>
                  )}
                </View>

                {/* Assign block */}
                {isAssignable && (
                  <View style={styles.actionBlock}>
                    <Text style={styles.blockLabel}>Assign to FRO *</Text>
                    <View style={styles.pickerBox}>
                      <Picker
                        selectedValue={selectedFro[rowId] || ""}
                        onValueChange={(v) => handleFroChange(rowId, v)}
                        style={styles.pickerText}
                      >
                        <Picker.Item label="Select FRO" value="" />
                        {ranges?.map((r) => (
                          <Picker.Item
                            key={r?.frouserid}
                            label={r?.froname}
                            value={r?.frouserid}
                          />
                        ))}
                      </Picker>
                    </View>
                    {aErr.assignedFroUserId ? (
                      <Text style={styles.errorText}>
                        {aErr.assignedFroUserId}
                      </Text>
                    ) : null}

                    <Text style={styles.blockLabel}>Remarks *</Text>
                    <TextInput
                      style={[styles.input, styles.textArea]}
                      placeholder="Enter remarks..."
                      placeholderTextColor={GREEN.muted}
                      multiline
                      maxLength={500}
                      value={dfoInitialRemarks[rowId] || ""}
                      onChangeText={(t) => handleRemarksChange(rowId, t)}
                    />
                    {aErr.dfoInitialRemarks ? (
                      <Text style={styles.errorText}>
                        {aErr.dfoInitialRemarks}
                      </Text>
                    ) : null}

                    <TouchableOpacity
                      style={styles.primaryBtn}
                      onPress={() => HandleAssignSubmit(rowId, row)}
                    >
                      <Ionicons name="send" size={16} color="#fff" />
                      <Text style={styles.primaryBtnText}>Assign</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Decision block */}
                {isDecidable && (
                  <View style={styles.actionBlock}>
                    {row.vss_file ? (
                      <TouchableOpacity
                        style={styles.linkBtn}
                        onPress={() => Linking.openURL(row.vss_file)}
                      >
                        <Ionicons
                          name="download-outline"
                          size={14}
                          color={GREEN.blue}
                        />
                        <Text style={styles.linkBtnText}>
                          Download VSS Fund Application
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    <Text style={styles.blockLabel}>DFO Decision *</Text>
                    <View style={styles.pickerBox}>
                      <Picker
                        selectedValue={dfoDecision[rowId] || ""}
                        onValueChange={(v) =>
                          handleDecisionChange(rowId, v)
                        }
                        style={styles.pickerText}
                      >
                        <Picker.Item label="Select" value="" />
                        <Picker.Item label="Approve" value="APPROVED" />
                        <Picker.Item label="Reject" value="REJECTED" />
                      </Picker>
                    </View>
                    {dErr.dfoDecision ? (
                      <Text style={styles.errorText}>{dErr.dfoDecision}</Text>
                    ) : null}

                    {dfoDecision[rowId] === "APPROVED" && (
                      <>
                        <Text style={styles.blockLabel}>
                          Sanctioned Amount *
                        </Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          placeholder="Enter amount..."
                          placeholderTextColor={GREEN.muted}
                          value={String(sanctionedAmount[rowId] ?? "")}
                          onChangeText={(t) =>
                            handleAmountChange(rowId, t.replace(/[^0-9.]/g, ""))
                          }
                        />
                        {dErr.sanctionedAmount ? (
                          <Text style={styles.errorText}>
                            {dErr.sanctionedAmount}
                          </Text>
                        ) : null}
                      </>
                    )}

                    <Text style={styles.blockLabel}>Final Remarks *</Text>
                    <TextInput
                      style={[styles.input, styles.textArea]}
                      placeholder="Enter final remarks..."
                      placeholderTextColor={GREEN.muted}
                      multiline
                      maxLength={500}
                      value={finalRemarks[rowId] || ""}
                      onChangeText={(t) =>
                        handleFinalRemarksChange(rowId, t)
                      }
                    />
                    {dErr.finalRemarks ? (
                      <Text style={styles.errorText}>{dErr.finalRemarks}</Text>
                    ) : null}

                    <TouchableOpacity
                      style={[
                        styles.primaryBtn,
                        { backgroundColor: GREEN.blue },
                      ]}
                      onPress={() => HandleDecisionSubmit(rowId, row)}
                    >
                      <Ionicons name="checkmark" size={16} color="#fff" />
                      <Text style={styles.primaryBtnText}>Submit Decision</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ============================================================
          VIEW DETAILS MODAL
         ============================================================ */}
      <Modal
        visible={showView}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowView(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: GREEN.page }}>
          <View style={styles.modalHeaderBar}>
            <TouchableOpacity
              onPress={() => setShowView(false)}
              style={{ padding: 6 }}
            >
              <Ionicons name="close" size={22} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.modalHeaderText} numberOfLines={1}>
              {viewRow?.application_no || "Incident Details"}
            </Text>
          </View>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 14 }}
          >
            {viewRow ? (
              <RenderSections row={viewRow} />
            ) : (
              <Text style={{ color: GREEN.muted, textAlign: "center" }}>
                No details
              </Text>
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

export default DFOCompensation;

/* ============================================================
   SUBCOMPONENT: DETAILS SECTIONS
   ============================================================ */
function RenderSections({ row }) {
  const sections = buildSections(row);
  if (!sections.length) {
    return (
      <Text style={{ color: GREEN.muted, textAlign: "center" }}>
        No details
      </Text>
    );
  }
  return (
    <>
      {sections.map((section, sIdx) => (
        <View key={sIdx} style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name={section.icon} size={14} color="#fff" />
            <Text style={styles.sectionHeaderText}>{section.title}</Text>
          </View>
          <View style={{ padding: 10 }}>
            {Object.entries(section.fields).map(([key, value]) => (
              <View key={key} style={styles.fieldRow}>
                <Text style={styles.fieldKey}>
                  {prettyLabel(key).toUpperCase()}
                </Text>
                <View>{renderValue(key, value)}</View>
              </View>
            ))}
          </View>
        </View>
      ))}
    </>
  );
}

/* ============================================================
   DETAILS HELPERS
   ============================================================ */
function buildSections(row) {
  if (!row) return [];
  const used = new Set();
  const pick = (keys) => {
    const obj = {};
    keys.forEach((k) => {
      if (k in row && !isHiddenField(k)) {
        obj[k] = row[k];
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
        "other_incident_location",
        "offence_location_name",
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
        "inspection_date",
        "inspection_time",
        "inspection_location",
        "inspection_officers",
        "field_inspection_report",
        "inspection_photos",
      ]),
    },
    {
      title: "FRO Recommendation",
      icon: "person-circle-outline",
      fields: pick([
        "assign_fro_user_id",
        "fro_remarks_observations",
        "fro_recommended_value",
      ]),
    },
    {
      title: "DFO Decision",
      icon: "gavel-outline",
      fields: pick([
        "dfo_initial_remarks",
        "dfo_decision",
        "dfo_final_remarks",
        "sanctioned_amount",
        "certified_value",
        "status_name",
      ]),
    },
    {
      title: "Bank Details",
      icon: "card-outline",
      fields: pick([
        "bank_name",
        "branch_name",
        "account_number",
        "ifsc_code",
        "bank_passbook_name",
      ]),
    },
    {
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
    },
  ];
  const remaining = {};
  Object.keys(row).forEach((k) => {
    if (!used.has(k) && !isHiddenField(k)) remaining[k] = row[k];
  });
  if (Object.keys(remaining).length) {
    sections.push({
      title: "Other Details",
      icon: "information-circle-outline",
      fields: remaining,
    });
  }
  return sections.filter((s) => Object.keys(s.fields).length > 0);
}

function renderValue(key, value) {
  if (value === null || value === undefined)
    return <Text style={styles.muted}>—</Text>;
  if (typeof value === "string" && value.trim() === "")
    return <Text style={styles.muted}>—</Text>;
  if (typeof value === "string" && value.trim() === "[]")
    return <Text style={styles.muted}>—</Text>;

  if (JSON_ARRAY_FIELDS.has(key)) {
    const parsed = tryParseJson(value);
    if (parsed === null) return <Text style={styles.muted}>—</Text>;
    return <JsonLikeRenderer parsed={parsed} fieldKey={key} />;
  }

  if (URL_FIELDS.has(key) || isUrl(value)) {
    if (isImageUrl(value)) {
      return (
        <TouchableOpacity onPress={() => Linking.openURL(value)}>
          <Image
            source={{ uri: value }}
            style={styles.docImg}
            resizeMode="cover"
          />
          <Text style={styles.linkText}>View file</Text>
        </TouchableOpacity>
      );
    }
    return (
      <TouchableOpacity onPress={() => Linking.openURL(value)}>
        <Text style={styles.linkText}>
          <Ionicons name="open-outline" size={12} /> Open file
        </Text>
      </TouchableOpacity>
    );
  }

  if (typeof value === "boolean") {
    return <Text style={styles.valueText}>{value ? "Yes" : "No"}</Text>;
  }

  if (
    /amount|value|sanctioned|recommended|certified/i.test(key) &&
    !isNaN(Number(value)) &&
    value !== ""
  ) {
    return (
      <Text style={styles.moneyText}>
        ₹ {formatCurrency(Number(value))}
      </Text>
    );
  }

  if (typeof value === "string") {
    const parsed = tryParseJson(value);
    if (parsed !== null && typeof parsed === "object") {
      return <JsonLikeRenderer parsed={parsed} fieldKey={key} />;
    }
  }

  return <Text style={styles.valueText}>{String(value)}</Text>;
}

function JsonLikeRenderer({ parsed, fieldKey }) {
  if (fieldKey === "inspection_officers") {
    if (!Array.isArray(parsed) || parsed.length === 0)
      return <Text style={styles.muted}>—</Text>;
    return (
      <View>
        {parsed.map((officer, idx) => (
          <View key={idx} style={styles.subItem}>
            <Text style={styles.subItemName}>
              {officer.officerName || "—"}
            </Text>
            {officer.officerDesignation ? (
              <Text style={styles.subItemSub}>
                {officer.officerDesignation}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (fieldKey === "inspection_photos" || fieldKey === "incident_photos") {
    if (!Array.isArray(parsed) || parsed.length === 0)
      return <Text style={styles.muted}>—</Text>;
    return (
      <View style={styles.photoGrid}>
        {parsed.map((photo, idx) => (
          <TouchableOpacity
            key={idx}
            style={styles.photoTile}
            onPress={() => photo.photoUrl && Linking.openURL(photo.photoUrl)}
          >
            <Image
              source={{ uri: photo.photoUrl }}
              style={styles.docImg}
              resizeMode="cover"
            />
            {(photo.photoLatitude || photo.photoLongitude) && (
              <Text style={styles.photoCoords} numberOfLines={1}>
                {photo.photoLatitude ?? "—"}, {photo.photoLongitude ?? "—"}
              </Text>
            )}
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return <Text style={styles.muted}>—</Text>;
    if (parsed.every((v) => v === null || typeof v !== "object")) {
      return (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
          {parsed.map((v, i) => (
            <View key={i} style={styles.chip}>
              <Text style={styles.chipText}>{String(v)}</Text>
            </View>
          ))}
        </View>
      );
    }
    return (
      <View>
        {parsed.map((item, idx) => {
          const entries = Object.entries(item).filter(
            ([k]) => !/_id$/i.test(k) && !isHiddenField(k)
          );
          return (
            <View key={idx} style={styles.subItem}>
              <Text style={styles.subItemHeader}>Item {idx + 1}</Text>
              {entries.map(([k, v]) => (
                <View key={k} style={styles.subItemRow}>
                  <Text style={styles.subItemKey}>{prettyLabel(k)}:</Text>
                  <Text style={styles.subItemVal} numberOfLines={3}>
                    {v === null || v === undefined || v === ""
                      ? "—"
                      : typeof v === "object"
                      ? JSON.stringify(v)
                      : String(v)}
                  </Text>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    );
  }

  const entries = Object.entries(parsed).filter(
    ([k]) => !/_id$/i.test(k) && !isHiddenField(k)
  );
  return (
    <View style={styles.subItem}>
      {entries.map(([k, v]) => (
        <View key={k} style={styles.subItemRow}>
          <Text style={styles.subItemKey}>{prettyLabel(k)}:</Text>
          <Text style={styles.subItemVal} numberOfLines={3}>
            {v === null || v === undefined || v === ""
              ? "—"
              : typeof v === "object"
              ? JSON.stringify(v)
              : String(v)}
          </Text>
        </View>
      ))}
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

  /* Tabs */
  tabRow: { gap: 8, paddingVertical: 4, paddingRight: 14 },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
  },
  tabBtnActive: { elevation: 4 },
  tabText: { fontSize: 12, fontWeight: "600" },
  tabBadge: {
    minWidth: 22,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Search */
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
  },
  searchInput: { flex: 1, fontSize: 13, color: GREEN.text, padding: 0 },
  showingText: { color: GREEN.muted, fontSize: 11, marginTop: 6 },

  loadingBlock: { padding: 40, alignItems: "center" },
  emptyBlock: { padding: 40, alignItems: "center" },

  /* Row card */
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
  rowViewBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: GREEN.blue,
    alignItems: "center",
    justifyContent: "center",
  },

  rowBadgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },

  actionBlock: {
    backgroundColor: GREEN.pale,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: GREEN.border,
  },
  blockLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.text,
    marginBottom: 4,
    marginTop: 6,
  },
  pickerBox: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    backgroundColor: "#fff",
  },
  pickerText: { fontSize: 13, color: GREEN.text },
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
  textArea: { minHeight: 60, textAlignVertical: "top" },
  errorText: {
    color: GREEN.danger,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "700",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: GREEN.leaf,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 10,
    elevation: 3,
  },
  primaryBtnText: { color: "#fff", fontSize: 13, fontWeight: "900" },

  linkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    marginTop: 4,
  },
  linkBtnText: {
    color: GREEN.blue,
    fontSize: 12,
    fontWeight: "700",
    textDecorationLine: "underline",
  },

  /* Modal */
  modalHeaderBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: GREEN.deep,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  modalHeaderText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    flex: 1,
  },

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
  sectionHeaderText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 0.3,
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
  moneyText: { color: GREEN.success, fontWeight: "900", fontSize: 13 },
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
  },
  subItemKey: {
    fontSize: 11,
    color: GREEN.muted,
    fontWeight: "700",
  },
  subItemVal: { fontSize: 11, color: GREEN.text, flex: 1 },
  subItemName: { fontSize: 12, fontWeight: "800", color: GREEN.text },
  subItemSub: { fontSize: 10, color: GREEN.muted },

  chip: {
    backgroundColor: GREEN.soft,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: GREEN.border,
  },
  chipText: { fontSize: 10, fontWeight: "700", color: GREEN.text },
});