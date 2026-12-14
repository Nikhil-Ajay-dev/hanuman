import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Provider } from "react-redux";

import { store } from "./reducers/allReducers";
import Home from "./screens/Home";
import HomeScreen from "./screens/HomeScreen";
import SiteLayout from "./sitelayout/SiteLayout";
import SessionChecking from "./sitelayout/SessionChecking";
import VolunteerRegistrationVerification from "./screens/VolunteerRegistrationVerification";
import VolunteerIncidentsReport from "./screens/VolunteerIncidentsReport";
import VolunteerRegistration from "./screens/VolunteerRegistration";
import IncidentReporting from "./screens/IncidentReporting";
import FarmerRegistration from "./screens/FarmerRegistration";
import DFOCompensation from "./screens/DFOCompensation";
import FroCompensation from "./screens/FroCompensation";

const Stack = createNativeStackNavigator();

export default function Routes() {
  return (
    <Provider store={store}>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{ headerShown: false }}
        >
          <Stack.Screen name="Home" component={Home} />

          <Stack.Screen name="HomeScreen" options={{ headerShown: false }}>
            {(props) => (
              <SessionChecking navigation={props.navigation}>
                <HomeScreen {...props} />
              </SessionChecking>
            )}
          </Stack.Screen>
          
          <Stack.Screen
            name="VolunteerRegistrationVerification"
            component={VolunteerRegistrationVerification}
            options={{ title: "Registration Verification" }}
          />
          <Stack.Screen
            name="VolunteerIncidentsReport"
            component={VolunteerIncidentsReport}
            options={{ title: "Incidents Report" }}
          />
          <Stack.Screen
            name="VolunteerRegistration"
            component={VolunteerRegistration}
            options={{ title: "Registration" }}
          />
          <Stack.Screen
            name="IncidentReporting"
            component={IncidentReporting}
            options={{ title: "Registration" }}
          />

          <Stack.Screen
            name="wildlifecompensation"
            component={FarmerRegistration}
            options={{ title: "FarmerRegistration" }}
          />
           <Stack.Screen
            name="dfocompensation"
            component={DFOCompensation}
            options={{ title: "dfocompensation" }}
          />

          <Stack.Screen
            name="frocompensation"
            component={FroCompensation}
            options={{ title: "FroCompensation" }}
          />

        </Stack.Navigator>
      </NavigationContainer>
    </Provider>
  );
}
