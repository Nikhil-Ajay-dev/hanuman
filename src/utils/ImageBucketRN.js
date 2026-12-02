import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";
import axios from "axios";
import * as Location from "expo-location";
import { hideLoader, showLoader } from "../actions";

/* ============================================================
   CONSTANTS
   ============================================================ */
export const IMG_UPLOAD_URL =
  "https://api.apfd.apcfss.in/socialwelfaredms/user-defined-path/file-upload/bucket/documents.socialwlfare.apcfss.in/";
export const IMG_DOWNLOAD_URL =
  "https://api.apfd.apcfss.in/socialwelfaredms/user-defined-path/file-download/bucket/documents.socialwlfare.apcfss.in/";

const SUPPORTED_FORMATS = [
  "image/jpg",
  "image/jpeg",
  "image/png",
  "application/pdf",
  "text/javascript",
  "video/mp4",
  "application/json",
  "application/vnd.google-earth.kml+xml",
  "image/svg+xml",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/zip",
  "application/x-zip-compressed",
  "",
];

const MAX_FILE_SIZE = 20971520; // 20 MB

/* ============================================================
   COMMON AXIOS POST — returns the response object or null
   ============================================================ */
const CommonAxiosPost = async (url, values) => {
  try {
    const res = await axios({
      url,
      method: "post",
      data: values,
      headers: {
        // Let axios set the multipart boundary itself.
        // Passing `multipart/form-data` string in RN strips the boundary
        // and the server rejects the upload with a 400.
        "Content-Type": "multipart/form-data",
        Accept: "application/json",
      },
      // 20 MB may take a while on slow connections
      timeout: 60000,
      // Ensure errors are raised for non-2xx so our catch block runs
      validateStatus: () => true,
    });

    console.warn("[ImageBucketRN] upload status =", res?.status);
    console.warn("[ImageBucketRN] upload body =", res?.data);

    return res;
  } catch (err) {
    console.error("[ImageBucketRN] axios error =", err);
    return null;
  }
};

/* ============================================================
   VALIDATION
   ============================================================ */
function validateFileTypeAndSize(file, size) {
  const maxSizeMB = size / (1024 * 1024);
  const fileSize = file.size || file.fileSize || 0;
  const fileType = file.mimeType || file.type || "";

  console.warn("[ImageBucketRN] validate — size:", fileSize, "type:", fileType);

  if (fileSize > size) {
    Alert.alert(
      "Error",
      `Please check your file size, it should be less than ${maxSizeMB}MB`
    );
    return false;
  }

  if (
    !SUPPORTED_FORMATS.includes(fileType) &&
    file.name?.split(".").pop()?.toLowerCase() !== "geojson"
  ) {
    Alert.alert(
      "Error",
      `Invalid file format. Your file type is ${file.name
        ?.split(".")
        .pop()
        ?.toLowerCase()}`
    );
    return false;
  }

  return true;
}

/* ============================================================
   LOCATION HELPERS (kept for other screens)
   ============================================================ */
export const getLocation = async (name, formik) => {
  let addressText = "";

  const locPermission = await Location.requestForegroundPermissionsAsync();
  if (!locPermission.granted) {
    console.log("Permission denied");
    return;
  }

  const loc = await Location.getCurrentPositionAsync({});
  const address = await Location.reverseGeocodeAsync({
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
  });

  if (address.length > 0) {
    const place = address[0];
    addressText = [
      place.formattedAddress,
      `Lat:${loc.coords.latitude}`,
      `Lng:${loc.coords.longitude}`,
    ]
      .filter(Boolean)
      .join(" - ");
  }

  if (addressText) {
    formik.setFieldValue(`${name}Location`, addressText);
  }
};

export const getDistanceFromCurrent = async (pastLat, pastLng) => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      console.log("Permission denied");
      return null;
    }

    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const { latitude, longitude } = current.coords;
    const toRad = (v) => (v * Math.PI) / 180;
    const R = 6371;

    const dLat = toRad(pastLat - latitude);
    const dLon = toRad(pastLng - longitude);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(latitude)) *
        Math.cos(toRad(pastLat)) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  } catch (error) {
    console.log("Error:", error);
    return null;
  }
};

/* ============================================================
   UPLOAD
   ============================================================ */
async function uploadFile(file, formik, path, name, size, dispatch) {
  console.warn("[ImageBucketRN] uploadFile START", { path, name });

  if (!validateFileTypeAndSize(file, size)) return;

  dispatch?.(showLoader("Please Wait"));

  try {
    const formData = new FormData();

    // Ensure a filename always exists
    const fileName =
      file.fileName ||
      file.name ||
      `upload_${Date.now()}.${(file.mimeType || "image/jpeg").split("/")[1] ||
        "jpg"}`;

    const mimeType = file.mimeType || file.type || "image/jpeg";

    formData.append("file", {
      uri: file.uri,
      name: fileName,
      type: mimeType,
    });

    console.warn("[ImageBucketRN] formData prepared:", {
      uri: file.uri,
      name: fileName,
      type: mimeType,
    });

    const url = `${IMG_UPLOAD_URL}${path}`;
    console.warn("[ImageBucketRN] POST →", url);

    const response = await CommonAxiosPost(url, formData);

    if (response?.status === 200) {
      const uploadedPath = IMG_DOWNLOAD_URL + response.data;
      console.warn("[ImageBucketRN] uploaded path =", uploadedPath);
      formik.setFieldValue(name, uploadedPath);
      formik.setFieldTouched(name, true);
      Alert.alert("Success", "File Uploaded Successfully");
    } else {
      console.warn(
        "[ImageBucketRN] upload failed — status:",
        response?.status,
        "body:",
        response?.data
      );
      formik.setFieldValue(name, "");
      Alert.alert(
        "Upload failed",
        `Server returned ${response?.status || "no response"}`
      );
    }
  } catch (error) {
    console.error("[ImageBucketRN] uploadFile catch =", error);
    formik.setFieldValue(name, "");
    Alert.alert(
      "Error",
      "Unfortunately, we encountered an error while uploading"
    );
  } finally {
    dispatch?.(hideLoader());
  }
}

/* ============================================================
   CAMERA
   ============================================================ */
async function openCamera(formik, path, name, size, dispatch) {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission required", "Camera access is needed");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"], // ← fixed (was MediaTypeOptions deprecated)
      quality: 0.7,
    });

    if (result.canceled) return;

    const file = result.assets[0];
    console.warn("[ImageBucketRN] camera asset =", file);

    await uploadFile(file, formik, path, name, size, dispatch);
  } catch (err) {
    console.error("[ImageBucketRN] openCamera error =", err);
    dispatch?.(hideLoader());
    Alert.alert("Error", "Something went wrong");
  }
}

/* ============================================================
   GALLERY
   ============================================================ */
async function openGallery(formik, path, name, size, dispatch) {
  try {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission required", "Gallery access is needed");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"], // ← fixed (was MediaTypeOptions.All deprecated)
      quality: 0.7,
    });

    console.warn("[ImageBucketRN] gallery result =", result);

    if (result.canceled) return;

    const file = result.assets[0];
    console.warn("[ImageBucketRN] gallery asset =", file);

    await uploadFile(file, formik, path, name, size, dispatch);
  } catch (err) {
    console.error("[ImageBucketRN] openGallery error =", err);
    dispatch?.(hideLoader());
    Alert.alert("Error", "Something went wrong");
  }
}

/* ============================================================
   DOCUMENT
   ============================================================ */
async function pickDocument(formik, path, name, size, dispatch) {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: SUPPORTED_FORMATS.filter(Boolean).concat([
        "application/vnd.geo+json",
        "*/*",
      ]),
      copyToCacheDirectory: true,
    });

    console.warn("[ImageBucketRN] document result =", result);

    if (result.canceled) return;

    const file = result.assets[0];
    await uploadFile(file, formik, path, name, size, dispatch);
  } catch (err) {
    console.error("[ImageBucketRN] pickDocument error =", err);
    dispatch?.(hideLoader());
    Alert.alert("Error", "Something went wrong");
  }
}

/* ============================================================
   MAIN ENTRY
   ============================================================ */
export default async function ImageBucketRN(
  formik,
  path,
  name,
  size = MAX_FILE_SIZE,
  mode = "all",
  dispatch
) {
  try {
    if (mode === "document") {
      return pickDocument(formik, path, name, size, dispatch);
    }

    if (mode === "camera") {
      return openCamera(formik, path, name, size, dispatch);
    }

    if (mode === "gallery") {
      return openGallery(formik, path, name, size, dispatch);
    }

    Alert.alert("Upload", "Choose option", [
      {
        text: "Camera",
        onPress: () => openCamera(formik, path, name, size, dispatch),
      },
      {
        text: "Gallery",
        onPress: () => openGallery(formik, path, name, size, dispatch),
      },
      {
        text: "Files",
        onPress: () => pickDocument(formik, path, name, size, dispatch),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  } catch (error) {
    console.error("[ImageBucketRN] main error =", error);
    dispatch?.(hideLoader());
    Alert.alert("Error", "Something went wrong");
  }
}