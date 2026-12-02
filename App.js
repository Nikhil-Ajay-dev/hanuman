import React from "react";
import { StyleSheet, View } from "react-native";
import Routes from "./src/routes";
import { ToastProvider } from "react-native-sprinkle-toast";

export default function App() {
  return (
    <View style={styles.container}>
            <ToastProvider>
      <Routes />
      </ToastProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});