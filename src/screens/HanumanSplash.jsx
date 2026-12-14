import React, { useEffect, useRef } from "react";
import { View, Image, StyleSheet, StatusBar } from "react-native";
// 1. Change to import expo-audio
import { useAudioPlayer, setAudioModeAsync } from "expo-audio";

const HanumanSplash = ({ onFinish }) => {
  // 2. Use useAudioPlayer to create a player instance (require local file)
  const player = useAudioPlayer(require("../../assets/hanuman.mp3"));

  useEffect(() => {
    // Configure audio mode (supports playing in silent mode)
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    }).catch((e) => console.log("Audio mode error:", e));

    // 3. Start playback and set looping
    if (player) {
      player.loop = true;
      player.volume = 0.8;
      player.play();
    }

    const timer = setTimeout(() => {
      onFinish?.();
    }, 10000);

    return () => {
      clearTimeout(timer);
      // 4. The player created by useAudioPlayer will be automatically released, but manual pause is safer
      if (player) {
        player.pause();
      }
    };
  }, [onFinish, player]);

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
  container: { flex: 1, backgroundColor: "#000" },
  fullScreenImage: { width: "100%", height: "100%" },
});