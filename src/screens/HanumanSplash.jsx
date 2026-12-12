import React, { useEffect } from "react";
import {
  View,
  Image,
  StyleSheet,
  StatusBar,
} from "react-native";

const HanumanSplash = ({ onFinish }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onFinish?.();
    }, 10000);

    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      <Image
        source={require("../../assets/Hanumansplash.png")}
        style={styles.fullScreenImage}
        resizeMode="cover"
      />
    </View>
  );
};

export default HanumanSplash;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },

  fullScreenImage: {
    width: "100%",
    height: "100%",
  },
});