/** Keep one unambiguous car. Reject small fragments and multiple plausible cars. */
export function dominantCar(labels, width, height, carClass = 7) {
  if (labels?.length !== width*height || width < 4 || height < 4) return {status:"unknown"};
  const seen = new Uint8Array(labels.length), queue = new Int32Array(labels.length);
  let largest = null, second = 0;
  for (let i=0; i<labels.length; i++) {
    if (seen[i] || labels[i] !== carClass) continue;
    let read=0, size=1, left=width, right=0, top=height, bottom=0;
    queue[0]=i; seen[i]=1;
    const add = j => {
      if (!seen[j] && labels[j] === carClass) {seen[j]=1; queue[size++]=j;}
    };
    while (read < size) {
      const current=queue[read++], x=current%width, y=(current-x)/width;
      left=Math.min(x,left); right=Math.max(x,right); top=Math.min(y,top); bottom=Math.max(y,bottom);
      if (x>0) add(current-1);
      if (x<width-1) add(current+1);
      if (y>0) add(current-width);
      if (y<height-1) add(current+width);
    }
    if (!largest || size > largest.size) {
      if (largest) second=largest.size;
      largest={size,left,right,top,bottom,pixels:queue.slice(0,size)};
    } else second=Math.max(second,size);
  }
  if (!largest || largest.size/labels.length < 0.035 || largest.right-largest.left < width*.15 || largest.bottom-largest.top < height*.10)
    return {status:"unknown"};
  if (second > largest.size*.27) return {status:"ambiguous"};
  const mask=new Uint8Array(labels.length);
  for (const i of largest.pixels) mask[i]=1;
  return {status:"ok",mask,...Object.fromEntries(["left","right","top","bottom"].map(k=>[k,largest[k]]))};
}
