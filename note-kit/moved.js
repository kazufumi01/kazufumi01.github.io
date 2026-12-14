// Old study notes opened at a single level (?level=basic / intermediate / advanced) now live as split notes
// under /sn/. Send those links to the new note; the plain URL (the complete edition) stays where it is.
(function(){
  var MOVED={
    'mix-balance-note':{basic:'basic/3-balance'},
    'meter-note':{basic:'basic/1-gain',intermediate:'mastering/intermediate/1-measure'},
    'eq-note':{basic:'basic/4-cleaning',intermediate:'intermediate/1-eq',advanced:'advanced/1-eq'},
    'reso-note':{basic:'basic/4-cleaning',intermediate:'intermediate/2-resonance'},
    'phase-note':{intermediate:'intermediate/8-stereo-phase'},
    'comp-note':{basic:'basic/5-comp',intermediate:'intermediate/3-comp'},
    'sat-note':{basic:'basic/9-color',intermediate:'intermediate/4-sat'},
    'stereo-note':{intermediate:'intermediate/8-stereo-phase'},
    'delay-basics-note':{basic:'basic/8-delay',intermediate:'intermediate/5-delay'},
    'analog-delay-note':{intermediate:'intermediate/5-delay'},
    'mod-note':{intermediate:'intermediate/9-modulation'},
    'er-note':{basic:'basic/7-reverb',intermediate:'intermediate/6-reverb'}
  };
  try{
    var lv=new URLSearchParams(location.search).get('level'),parts=location.pathname.split('/').filter(Boolean);
    var i=parts.length-1;while(i>=0&&(parts[i]==='en'||parts[i]==='index.html'))i--;
    var m=MOVED[parts[i]],to=m&&m[lv];
    if(to){var base=location.pathname.slice(0,location.pathname.indexOf('/'+parts[i]+'/')+1);
      location.replace(base+'sn/'+to+'/'+(parts.indexOf('en')>i?'en/':''));}
  }catch(e){}
})();
