import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { enableScreens } from 'react-native-screens';

// Import your screens
import Login from './src/Screens/Login';
import TeacherMainScreen from './src/Screens/TeacherMainScreen';
import StudentScreen1 from './src/Screens/StudentScreen1';
import AdminScreen1 from './src/Screens/AdminScreen1';
import AdminScreen2_ViewTimetable from './src/Screens/AdminScreen2_ViewTimetable';
import AdminScreen3_ViewAttendance from './src/Screens/AdminScreen3_ViewAttendance';
import AdminScreen4_DeleteData from './src/Screens/AdminScreen4_DeleteData';
import AdminNotificationScreen from './src/Screens/AdminNotificationScreen';
import AdminSeatingPlanScreen from './src/Screens/AdminSeatingPlanScreen';
import StudentScreen3_Attendance from './src/Screens/StudentScreen3_Attendance';
import StudentScreen4_AttendanceDetails from './src/Screens/StudentScreen4_AttendanceDetails';
import StudentScreen2 from './src/Screens/StudentScreen2';
import TeacherScreen3_ViewAttendance from './src/Screens/TeacherScreen3_ViewAttendance';
import TeacherScreen2_Attendance from './src/Screens/TeacherScreen2_Attendance';
import TeacherScreen4_WeekTimetable from './src/Screens/TeacherScreen4_WeekTimetable';
import TeacherScreen5_missedClasses from './src/Screens/TeacherScreen5_missedClasses';
import NotificationScreen from './src/Screens/NotificationScreen';

enableScreens();
const Stack = createStackNavigator();

const App = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Login">
        <Stack.Screen name="Login" component={Login} options={{ headerShown: false }} />
        <Stack.Screen name="StudentScreen1" component={StudentScreen1} options={{ headerShown: false }} />
        <Stack.Screen name="StudentScreen2" component={StudentScreen2} options={{ headerShown: false }} />
        <Stack.Screen name="StudentScreen3_Attendance" component={StudentScreen3_Attendance} options={{ headerShown: false }} />
        <Stack.Screen name="StudentScreen4_AttendanceDetails" component={StudentScreen4_AttendanceDetails} options={{ headerShown: false }} />

        <Stack.Screen name="TeacherMainScreen" component={TeacherMainScreen} options={{ headerShown: false }} />
        <Stack.Screen name="TeacherScreen2_Attendance" component={TeacherScreen2_Attendance} options={{ headerShown: false }} />
        <Stack.Screen 
          name="TeacherScreen3_ViewAttendance" 
          component={TeacherScreen3_ViewAttendance} 
          initialParams={{ secId: 1, subject: 'Object Oriented Programming', section: 'BSSE-1B' }}
          options={{ headerShown: false }} 
        />
        <Stack.Screen name="TeacherScreen4_WeekTimetable" component={TeacherScreen4_WeekTimetable} options={{ headerShown: false }} />
        <Stack.Screen name="TeacherScreen5_missedClasses" component={TeacherScreen5_missedClasses} options={{ headerShown: false }} />

        <Stack.Screen name="NotificationScreen" component={NotificationScreen} options={{ headerShown: false }} />

        <Stack.Screen name="AdminScreen1" component={AdminScreen1} options={{ headerShown: false }} />
        <Stack.Screen name="AdminScreen2_ViewTimetable" component={AdminScreen2_ViewTimetable} options={{ headerShown: false }} />
        <Stack.Screen name="AdminScreen3_ViewAttendance" component={AdminScreen3_ViewAttendance} options={{ headerShown: false }} />
        <Stack.Screen name="AdminScreen4_DeleteData" component={AdminScreen4_DeleteData} options={{ headerShown: false }} />
        <Stack.Screen name="AdminNotificationScreen" component={AdminNotificationScreen} options={{ headerShown: false }} />
        <Stack.Screen name="AdminSeatingPlanScreen" component={AdminSeatingPlanScreen} options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>

    //<StudentScreen3_Attendance/>
    // <StudentScreen4_AttendanceDetails/>
    //<StudentScreen2/>
    // <TeacherMainScreen/>
    // <TeacherScreen3_ViewAttendance/>
    //<TeacherScreen2_Attendance/>
  );
};

export default App;