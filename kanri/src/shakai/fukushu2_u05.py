from lib import *
import c2_u05
f=lambda n,s:FACES[(2,5,n)][s]
fk2(5,'地理','日本の人口',1,f(1,1),f(2,1))
fk2(5,'地理','日本の人口',2,f(3,0),f(3,1))
