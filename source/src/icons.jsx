import React from 'react';
import { ShoppingBasket, UtensilsCrossed, Car, House, ReceiptText, HeartPulse, GraduationCap, Shirt, Plane, Gift, Landmark, ShieldCheck, Briefcase, Shapes,
  Banknote, HardHat, TrendingUp, KeyRound, CirclePlus, ArrowLeftRight } from 'lucide-react';
const M = { food:[ShoppingBasket,145], out:[UtensilsCrossed,22], car:[Car,215], home:[House,265], bill:[ReceiptText,42], health:[HeartPulse,350], edu:[GraduationCap,195],
  wear:[Shirt,315], fun:[Plane,175], gift:[Gift,335], loan:[Landmark,235], ins:[ShieldCheck,100], work:[Briefcase,28], other:[Shapes,220],
  salary:[Banknote,145], project:[HardHat,35], invest:[TrendingUp,215], rent:[KeyRound,265], oinc:[CirclePlus,185], trf:[ArrowLeftRight,220] };
export function CatIcon({ id }) {
  const [I, hue] = M[id] || M.other;
  return <span className="cat-icon" style={{ '--h': hue }} aria-hidden="true"><I size={22} strokeWidth={2} /></span>;
}
