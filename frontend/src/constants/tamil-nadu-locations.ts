import type { UserRole } from "../types/auth.types";

/**
 * Local offline dataset of Tamil Nadu's 38 districts and commonly used cities & towns.
 * Compiled from Tamil Nadu district & municipal administrative listings so search
 * never depends on an external network request.
 */
export interface TamilNaduLocation {
  id: string;
  name: string;
  district: string;
  category: "City" | "District HQ" | "Town";
  displayLabel: string;
  aliases?: string[];
}

export const TAMIL_NADU_LOCATIONS: readonly TamilNaduLocation[] = [
  // Major Metro & Requested Cities/Towns (kept cleanly organized by district)
  { id: "chennai", name: "Chennai", district: "Chennai", category: "City", displayLabel: "Chennai", aliases: ["Madras", "Greater Chennai"] },
  { id: "madurai", name: "Madurai", district: "Madurai", category: "City", displayLabel: "Madurai" },
  { id: "coimbatore", name: "Coimbatore", district: "Coimbatore", category: "City", displayLabel: "Coimbatore", aliases: ["Kovai"] },
  { id: "tiruchirappalli", name: "Tiruchirappalli", district: "Tiruchirappalli", category: "City", displayLabel: "Tiruchirappalli", aliases: ["Trichy", "Tiruchy"] },
  { id: "salem", name: "Salem", district: "Salem", category: "City", displayLabel: "Salem" },
  { id: "tirunelveli", name: "Tirunelveli", district: "Tirunelveli", category: "City", displayLabel: "Tirunelveli", aliases: ["Nellai"] },
  { id: "erode", name: "Erode", district: "Erode", category: "City", displayLabel: "Erode" },
  { id: "vellore", name: "Vellore", district: "Vellore", category: "City", displayLabel: "Vellore" },
  { id: "thanjavur", name: "Thanjavur", district: "Thanjavur", category: "City", displayLabel: "Thanjavur", aliases: ["Tanjore"] },
  { id: "dindigul", name: "Dindigul", district: "Dindigul", category: "City", displayLabel: "Dindigul" },
  { id: "tiruppur", name: "Tiruppur", district: "Tiruppur", category: "City", displayLabel: "Tiruppur", aliases: ["Tirupur"] },
  { id: "thoothukudi", name: "Thoothukudi", district: "Thoothukudi", category: "City", displayLabel: "Thoothukudi", aliases: ["Tuticorin"] },
  { id: "cuddalore", name: "Cuddalore", district: "Cuddalore", category: "City", displayLabel: "Cuddalore" },
  { id: "kanchipuram", name: "Kanchipuram", district: "Kanchipuram", category: "District HQ", displayLabel: "Kanchipuram", aliases: ["Kancheepuram"] },
  { id: "ramanathapuram", name: "Ramanathapuram", district: "Ramanathapuram", category: "District HQ", displayLabel: "Ramanathapuram", aliases: ["Ramnad"] },
  { id: "kanyakumari", name: "Kanyakumari", district: "Kanniyakumari", category: "Town", displayLabel: "Kanyakumari, Kanniyakumari", aliases: ["Kanniyakumari", "Cape Comorin"] },
  { id: "nagercoil", name: "Nagercoil", district: "Kanniyakumari", category: "City", displayLabel: "Nagercoil, Kanniyakumari" },
  { id: "virudhunagar", name: "Virudhunagar", district: "Virudhunagar", category: "District HQ", displayLabel: "Virudhunagar" },
  { id: "sivakasi", name: "Sivakasi", district: "Virudhunagar", category: "City", displayLabel: "Sivakasi, Virudhunagar" },
  { id: "kariapatti", name: "Kariapatti", district: "Virudhunagar", category: "Town", displayLabel: "Kariapatti, Virudhunagar" },
  { id: "kovilpatti", name: "Kovilpatti", district: "Thoothukudi", category: "Town", displayLabel: "Kovilpatti, Thoothukudi" },

  // Remaining District Headquarters & Prominent Cities / Towns across all 38 districts
  { id: "ariyalur", name: "Ariyalur", district: "Ariyalur", category: "District HQ", displayLabel: "Ariyalur" },
  { id: "jayankondam", name: "Jayankondam", district: "Ariyalur", category: "Town", displayLabel: "Jayankondam, Ariyalur" },

  { id: "chengalpattu", name: "Chengalpattu", district: "Chengalpattu", category: "District HQ", displayLabel: "Chengalpattu" },
  { id: "tambaram", name: "Tambaram", district: "Chengalpattu", category: "City", displayLabel: "Tambaram, Chengalpattu" },
  { id: "mahabalipuram", name: "Mahabalipuram", district: "Chengalpattu", category: "Town", displayLabel: "Mahabalipuram, Chengalpattu", aliases: ["Mamallapuram"] },
  { id: "maraimalai-nagar", name: "Maraimalai Nagar", district: "Chengalpattu", category: "Town", displayLabel: "Maraimalai Nagar, Chengalpattu" },

  { id: "pollachi", name: "Pollachi", district: "Coimbatore", category: "Town", displayLabel: "Pollachi, Coimbatore" },
  { id: "mettupalayam", name: "Mettupalayam", district: "Coimbatore", category: "Town", displayLabel: "Mettupalayam, Coimbatore" },
  { id: "valparai", name: "Valparai", district: "Coimbatore", category: "Town", displayLabel: "Valparai, Coimbatore" },

  { id: "chidambaram", name: "Chidambaram", district: "Cuddalore", category: "Town", displayLabel: "Chidambaram, Cuddalore" },
  { id: "neyveli", name: "Neyveli", district: "Cuddalore", category: "Town", displayLabel: "Neyveli, Cuddalore" },
  { id: "panruti", name: "Panruti", district: "Cuddalore", category: "Town", displayLabel: "Panruti, Cuddalore" },
  { id: "vriddhachalam", name: "Vriddhachalam", district: "Cuddalore", category: "Town", displayLabel: "Vriddhachalam, Cuddalore", aliases: ["Virudhachalam"] },

  { id: "dharmapuri", name: "Dharmapuri", district: "Dharmapuri", category: "District HQ", displayLabel: "Dharmapuri" },
  { id: "harur", name: "Harur", district: "Dharmapuri", category: "Town", displayLabel: "Harur, Dharmapuri" },
  { id: "palacode", name: "Palacode", district: "Dharmapuri", category: "Town", displayLabel: "Palacode, Dharmapuri" },

  { id: "palani", name: "Palani", district: "Dindigul", category: "Town", displayLabel: "Palani, Dindigul" },
  { id: "kodaikanal", name: "Kodaikanal", district: "Dindigul", category: "Town", displayLabel: "Kodaikanal, Dindigul" },
  { id: "oddanchatram", name: "Oddanchatram", district: "Dindigul", category: "Town", displayLabel: "Oddanchatram, Dindigul" },

  { id: "gobichettipalayam", name: "Gobichettipalayam", district: "Erode", category: "Town", displayLabel: "Gobichettipalayam, Erode", aliases: ["Gobi"] },
  { id: "bhavani", name: "Bhavani", district: "Erode", category: "Town", displayLabel: "Bhavani, Erode" },
  { id: "sathyamangalam", name: "Sathyamangalam", district: "Erode", category: "Town", displayLabel: "Sathyamangalam, Erode" },
  { id: "perundurai", name: "Perundurai", district: "Erode", category: "Town", displayLabel: "Perundurai, Erode" },

  { id: "kallakurichi", name: "Kallakurichi", district: "Kallakurichi", category: "District HQ", displayLabel: "Kallakurichi" },
  { id: "tirukoilur", name: "Tirukoilur", district: "Kallakurichi", category: "Town", displayLabel: "Tirukoilur, Kallakurichi" },
  { id: "ulundurpet", name: "Ulundurpet", district: "Kallakurichi", category: "Town", displayLabel: "Ulundurpet, Kallakurichi" },

  { id: "sriperumbudur", name: "Sriperumbudur", district: "Kanchipuram", category: "Town", displayLabel: "Sriperumbudur, Kanchipuram" },

  { id: "marthandam", name: "Marthandam", district: "Kanniyakumari", category: "Town", displayLabel: "Marthandam, Kanniyakumari" },
  { id: "kuzhithurai", name: "Kuzhithurai", district: "Kanniyakumari", category: "Town", displayLabel: "Kuzhithurai, Kanniyakumari" },

  { id: "karur", name: "Karur", district: "Karur", category: "District HQ", displayLabel: "Karur" },
  { id: "kulithalai", name: "Kulithalai", district: "Karur", category: "Town", displayLabel: "Kulithalai, Karur" },

  { id: "krishnagiri", name: "Krishnagiri", district: "Krishnagiri", category: "District HQ", displayLabel: "Krishnagiri" },
  { id: "hosur", name: "Hosur", district: "Krishnagiri", category: "City", displayLabel: "Hosur, Krishnagiri" },
  { id: "denkanikottai", name: "Denkanikottai", district: "Krishnagiri", category: "Town", displayLabel: "Denkanikottai, Krishnagiri" },

  { id: "melur", name: "Melur", district: "Madurai", category: "Town", displayLabel: "Melur, Madurai" },
  { id: "thirumangalam", name: "Thirumangalam", district: "Madurai", category: "Town", displayLabel: "Thirumangalam, Madurai" },
  { id: "usilampatti", name: "Usilampatti", district: "Madurai", category: "Town", displayLabel: "Usilampatti, Madurai" },

  { id: "mayiladuthurai", name: "Mayiladuthurai", district: "Mayiladuthurai", category: "District HQ", displayLabel: "Mayiladuthurai" },
  { id: "sirkazhi", name: "Sirkazhi", district: "Mayiladuthurai", category: "Town", displayLabel: "Sirkazhi, Mayiladuthurai" },

  { id: "nagapattinam", name: "Nagapattinam", district: "Nagapattinam", category: "District HQ", displayLabel: "Nagapattinam" },
  { id: "velankanni", name: "Velankanni", district: "Nagapattinam", category: "Town", displayLabel: "Velankanni, Nagapattinam" },
  { id: "vedaranyam", name: "Vedaranyam", district: "Nagapattinam", category: "Town", displayLabel: "Vedaranyam, Nagapattinam" },

  { id: "namakkal", name: "Namakkal", district: "Namakkal", category: "District HQ", displayLabel: "Namakkal" },
  { id: "rasipuram", name: "Rasipuram", district: "Namakkal", category: "Town", displayLabel: "Rasipuram, Namakkal" },
  { id: "tiruchengode", name: "Tiruchengode", district: "Namakkal", category: "Town", displayLabel: "Tiruchengode, Namakkal" },
  { id: "kumarapalayam", name: "Kumarapalayam", district: "Namakkal", category: "Town", displayLabel: "Kumarapalayam, Namakkal" },

  { id: "udhagamandalam", name: "Udhagamandalam (Ooty)", district: "The Nilgiris", category: "District HQ", displayLabel: "Udhagamandalam (Ooty), The Nilgiris", aliases: ["Ooty", "Nilgiris", "The Nilgiris"] },
  { id: "coonoor", name: "Coonoor", district: "The Nilgiris", category: "Town", displayLabel: "Coonoor, The Nilgiris" },
  { id: "gudalur", name: "Gudalur", district: "The Nilgiris", category: "Town", displayLabel: "Gudalur, The Nilgiris" },

  { id: "perambalur", name: "Perambalur", district: "Perambalur", category: "District HQ", displayLabel: "Perambalur" },

  { id: "pudukkottai", name: "Pudukkottai", district: "Pudukkottai", category: "District HQ", displayLabel: "Pudukkottai" },
  { id: "aranthangi", name: "Aranthangi", district: "Pudukkottai", category: "Town", displayLabel: "Aranthangi, Pudukkottai" },

  { id: "paramakudi", name: "Paramakudi", district: "Ramanathapuram", category: "Town", displayLabel: "Paramakudi, Ramanathapuram" },
  { id: "rameswaram", name: "Rameswaram", district: "Ramanathapuram", category: "Town", displayLabel: "Rameswaram, Ramanathapuram" },

  { id: "ranipet", name: "Ranipet", district: "Ranipet", category: "District HQ", displayLabel: "Ranipet" },
  { id: "arakkonam", name: "Arakkonam", district: "Ranipet", category: "Town", displayLabel: "Arakkonam, Ranipet" },
  { id: "arcot", name: "Arcot", district: "Ranipet", category: "Town", displayLabel: "Arcot, Ranipet" },
  { id: "walajapet", name: "Walajapet", district: "Ranipet", category: "Town", displayLabel: "Walajapet, Ranipet" },

  { id: "mettur", name: "Mettur", district: "Salem", category: "Town", displayLabel: "Mettur, Salem" },
  { id: "attur", name: "Attur", district: "Salem", category: "Town", displayLabel: "Attur, Salem" },
  { id: "sankagiri", name: "Sankagiri", district: "Salem", category: "Town", displayLabel: "Sankagiri, Salem" },

  { id: "sivaganga", name: "Sivaganga", district: "Sivaganga", category: "District HQ", displayLabel: "Sivaganga", aliases: ["Sivagangai"] },
  { id: "karaikudi", name: "Karaikudi", district: "Sivaganga", category: "City", displayLabel: "Karaikudi, Sivaganga" },
  { id: "devakottai", name: "Devakottai", district: "Sivaganga", category: "Town", displayLabel: "Devakottai, Sivaganga" },
  { id: "manamadurai", name: "Manamadurai", district: "Sivaganga", category: "Town", displayLabel: "Manamadurai, Sivaganga" },

  { id: "tenkasi", name: "Tenkasi", district: "Tenkasi", category: "District HQ", displayLabel: "Tenkasi" },
  { id: "sankarankovil", name: "Sankarankovil", district: "Tenkasi", category: "Town", displayLabel: "Sankarankovil, Tenkasi" },
  { id: "kadayanallur", name: "Kadayanallur", district: "Tenkasi", category: "Town", displayLabel: "Kadayanallur, Tenkasi" },
  { id: "sengottai", name: "Sengottai", district: "Tenkasi", category: "Town", displayLabel: "Sengottai, Tenkasi" },

  { id: "kumbakonam", name: "Kumbakonam", district: "Thanjavur", category: "City", displayLabel: "Kumbakonam, Thanjavur" },
  { id: "pattukkottai", name: "Pattukkottai", district: "Thanjavur", category: "Town", displayLabel: "Pattukkottai, Thanjavur" },

  { id: "theni", name: "Theni", district: "Theni", category: "District HQ", displayLabel: "Theni", aliases: ["Theni Allinagaram"] },
  { id: "cumbum", name: "Cumbum", district: "Theni", category: "Town", displayLabel: "Cumbum, Theni" },
  { id: "bodinayakanur", name: "Bodinayakanur", district: "Theni", category: "Town", displayLabel: "Bodinayakanur, Theni", aliases: ["Bodi"] },
  { id: "periyakulam", name: "Periyakulam", district: "Theni", category: "Town", displayLabel: "Periyakulam, Theni" },

  { id: "tiruchendur", name: "Tiruchendur", district: "Thoothukudi", category: "Town", displayLabel: "Tiruchendur, Thoothukudi" },
  { id: "kayalpattinam", name: "Kayalpattinam", district: "Thoothukudi", category: "Town", displayLabel: "Kayalpattinam, Thoothukudi" },

  { id: "srirangam", name: "Srirangam", district: "Tiruchirappalli", category: "Town", displayLabel: "Srirangam, Tiruchirappalli" },
  { id: "manapparai", name: "Manapparai", district: "Tiruchirappalli", category: "Town", displayLabel: "Manapparai, Tiruchirappalli" },
  { id: "thuraiyur", name: "Thuraiyur", district: "Tiruchirappalli", category: "Town", displayLabel: "Thuraiyur, Tiruchirappalli" },
  { id: "lalgudi", name: "Lalgudi", district: "Tiruchirappalli", category: "Town", displayLabel: "Lalgudi, Tiruchirappalli" },

  { id: "palayamkottai", name: "Palayamkottai", district: "Tirunelveli", category: "Town", displayLabel: "Palayamkottai, Tirunelveli" },
  { id: "ambasamudram", name: "Ambasamudram", district: "Tirunelveli", category: "Town", displayLabel: "Ambasamudram, Tirunelveli" },
  { id: "valliyur", name: "Valliyur", district: "Tirunelveli", category: "Town", displayLabel: "Valliyur, Tirunelveli" },

  { id: "tirupattur", name: "Tirupattur", district: "Tirupattur", category: "District HQ", displayLabel: "Tirupattur", aliases: ["Tirupathur"] },
  { id: "ambur", name: "Ambur", district: "Tirupattur", category: "Town", displayLabel: "Ambur, Tirupattur" },
  { id: "vaniyambadi", name: "Vaniyambadi", district: "Tirupattur", category: "Town", displayLabel: "Vaniyambadi, Tirupattur" },

  { id: "dharapuram", name: "Dharapuram", district: "Tiruppur", category: "Town", displayLabel: "Dharapuram, Tiruppur" },
  { id: "udumalaipettai", name: "Udumalaipettai", district: "Tiruppur", category: "Town", displayLabel: "Udumalaipettai, Tiruppur", aliases: ["Udumalpet"] },
  { id: "palladam", name: "Palladam", district: "Tiruppur", category: "Town", displayLabel: "Palladam, Tiruppur" },
  { id: "avanashi", name: "Avanashi", district: "Tiruppur", category: "Town", displayLabel: "Avanashi, Tiruppur" },
  { id: "kangeyam", name: "Kangeyam", district: "Tiruppur", category: "Town", displayLabel: "Kangeyam, Tiruppur" },

  { id: "tiruvallur", name: "Tiruvallur", district: "Tiruvallur", category: "District HQ", displayLabel: "Tiruvallur", aliases: ["Thiruvallur"] },
  { id: "avadi", name: "Avadi", district: "Tiruvallur", category: "City", displayLabel: "Avadi, Tiruvallur" },
  { id: "poonamallee", name: "Poonamallee", district: "Tiruvallur", category: "Town", displayLabel: "Poonamallee, Tiruvallur" },
  { id: "tiruttani", name: "Tiruttani", district: "Tiruvallur", category: "Town", displayLabel: "Tiruttani, Tiruvallur" },

  { id: "tiruvannamalai", name: "Tiruvannamalai", district: "Tiruvannamalai", category: "District HQ", displayLabel: "Tiruvannamalai" },
  { id: "arani", name: "Arani", district: "Tiruvannamalai", category: "Town", displayLabel: "Arani, Tiruvannamalai" },
  { id: "cheyyar", name: "Cheyyar", district: "Tiruvannamalai", category: "Town", displayLabel: "Cheyyar, Tiruvannamalai" },
  { id: "vandavasi", name: "Vandavasi", district: "Tiruvannamalai", category: "Town", displayLabel: "Vandavasi, Tiruvannamalai" },

  { id: "tiruvarur", name: "Tiruvarur", district: "Tiruvarur", category: "District HQ", displayLabel: "Tiruvarur", aliases: ["Thiruvarur"] },
  { id: "mannargudi", name: "Mannargudi", district: "Tiruvarur", category: "Town", displayLabel: "Mannargudi, Tiruvarur" },
  { id: "thiruthuraipoondi", name: "Thiruthuraipoondi", district: "Tiruvarur", category: "Town", displayLabel: "Thiruthuraipoondi, Tiruvarur" },

  { id: "gudiyatham", name: "Gudiyatham", district: "Vellore", category: "Town", displayLabel: "Gudiyatham, Vellore" },
  { id: "katpadi", name: "Katpadi", district: "Vellore", category: "Town", displayLabel: "Katpadi, Vellore" },

  { id: "viluppuram", name: "Viluppuram", district: "Viluppuram", category: "District HQ", displayLabel: "Viluppuram", aliases: ["Villupuram"] },
  { id: "tindivanam", name: "Tindivanam", district: "Viluppuram", category: "Town", displayLabel: "Tindivanam, Viluppuram" },

  { id: "rajapalayam", name: "Rajapalayam", district: "Virudhunagar", category: "Town", displayLabel: "Rajapalayam, Virudhunagar" },
  { id: "aruppukottai", name: "Aruppukottai", district: "Virudhunagar", category: "Town", displayLabel: "Aruppukottai, Virudhunagar" },
  { id: "srivilliputhur", name: "Srivilliputhur", district: "Virudhunagar", category: "Town", displayLabel: "Srivilliputhur, Virudhunagar" },
  { id: "sattur", name: "Sattur", district: "Virudhunagar", category: "Town", displayLabel: "Sattur, Virudhunagar" },
];

export const POPULAR_TAMIL_NADU_IDS: readonly string[] = [
  "chennai",
  "madurai",
  "coimbatore",
  "tiruchirappalli",
  "salem",
  "tirunelveli",
  "erode",
  "vellore",
  "thanjavur",
  "dindigul",
  "tiruppur",
  "thoothukudi",
];

export const ROLE_LABELS: Record<UserRole, string> = {
  worker: "Worker",
  recruiter: "Recruiter",
};
