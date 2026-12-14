import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import Routes from "./src/routes";
import { ToastProvider } from "react-native-sprinkle-toast";

import HanumanSplash from "./src/screens/HanumanSplash";
import { ImagePickerSheetHost } from "./src/utils/ImagePickerSheet";

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return (
      <HanumanSplash
        onFinish={() => setShowSplash(false)}
      />
    );
  }

  return (
    <View style={styles.container}>
      <ToastProvider>
        <Routes />
         <ImagePickerSheetHost />
      </ToastProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});