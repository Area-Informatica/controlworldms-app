import { useTheme } from "@/hooks/use-theme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";

export function Marca({ tamano = 76 }: { tamano?: number }) {
  const tema = useTheme();
  return (
    <View
      style={{
        width: tamano,
        height: tamano,
        borderRadius: tamano * 0.28,
        backgroundColor: tema.heroDeep,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons
        name="globe-outline"
        size={tamano * 0.62}
        color={tema.onPrimary}
      />
    </View>
  );
}
